describe("AgentWeave kept Android sessions", () => {
  const keepsSession = (id: string) => id === TARGET.environmentId;
  const answered = () => Effect.succeed("answered" as const);
  const forTarget = (_attempt: number, target: ConnectionTarget) => Effect.succeed(preparedFor(target));
  const probeConfig = () => Effect.succeed(PROBE_CAPABLE_CONFIG);
  for (const jitter of [1.45e19, NaN, Infinity, -1]) {
    it.effect(`bounds first loss and later retries with invalid jitter ${jitter}`, () =>
      Effect.gen(function* () {
        const harness = yield* makeHarness({
          keepsSession, jitter,
          prepare: (attempt, target) => attempt === 2
            ? Effect.fail(new ConnectionTransientError({ reason: "network", detail: "Offline" }))
            : forTarget(attempt, target),
        });
        const supervisor = yield* EnvironmentSupervisor.make(RELAY_ENTRY, {
          initiallyDesired: true,
        }).pipe(Effect.provide(harness.dependencies));
        yield* awaitState(supervisor.state, (s) => s.phase === "connected");
        yield* harness.closeLatestSession();
        yield* TestClock.adjust("1 millis");
        const first = yield* SubscriptionRef.get(supervisor.state);
        expect(first.phase).toBe("backoff");
        expect(first.retryAt).toBe(188);
        yield* TestClock.adjust("250 millis");
        const next = yield* SubscriptionRef.get(supervisor.state);
        expect(next.phase).toBe("backoff");
        expect(next.retryAt).toBe(1538);
        yield* TestClock.adjust("2 seconds");
        expect(yield* Ref.get(harness.prepareCount)).toBe(3);
        expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "connected", generation: 2});
      }).pipe(Effect.provide(TestClock.layer())),
    );
  }
  for (const [name, entry] of [["lan", LAN_ENTRY], ["relay", RELAY_ENTRY]] as const) {
    for (const reason of ["application-active-probe", "application-active-long"] as const) {
      it.effect(`reuses ${name} after ${reason} even if HTTP answers before a 2s probe`, () =>
        Effect.gen(function* () {
          const harness = yield* makeHarness({
            keepsSession, prepare: forTarget, checkHost: answered, initialConfig: probeConfig,
            probe: () => Effect.sleep("2 seconds"),
          });
          const supervisor = yield* EnvironmentSupervisor.make(entry, { initiallyDesired: true }).pipe(Effect.provide(harness.dependencies));
          yield* awaitState(supervisor.state, (s) => s.phase === "connected");
          yield* harness.wake(reason);
          yield* TestClock.adjust("2100 millis");
          expect({
            dials: yield* Ref.get(harness.prepareCount),
            sessions: yield* Ref.get(harness.sessionCount),
            closed: yield* Ref.get(harness.releaseCount),
            state: yield* SubscriptionRef.get(supervisor.state),
          }).toMatchObject({
            dials: 1, sessions: 1, closed: 0,
            state: { phase: "connected", generation: 1, confirmedResumes: 1 },
          });
        }).pipe(Effect.provide(TestClock.layer())),
      );
    }
  }
  it.effect("leaves an ongoing retry handshake alone after a long resume", () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness({
        keepsSession, prepare: forTarget,
        ready: (n) => n === 2 ? Effect.sleep("2 seconds") : Effect.void,
      });
      const supervisor = yield* EnvironmentSupervisor.make(RELAY_ENTRY, { initiallyDesired: true }).pipe(Effect.provide(harness.dependencies));
      yield* awaitState(supervisor.state, (s) => s.phase === "connected");
      yield* harness.closeLatestSession();
      yield* TestClock.adjust("300 millis");
      expect(yield* Ref.get(harness.sessionCount)).toBe(2);
      expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "connecting", stage: "synchronizing"});
      yield* harness.wake("application-active-long");
      yield* TestClock.adjust("2100 millis");
      expect(yield* Ref.get(harness.prepareCount)).toBe(2);
      expect(yield* Ref.get(harness.releaseCount)).toBe(1);
      expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "connected", generation: 2});
    }).pipe(Effect.provide(TestClock.layer())),
  );

  it.effect("replaces a dead remote socket after 6s, with no earlier speculative dial", () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness({
        keepsSession, prepare: forTarget, checkHost: answered, initialConfig: probeConfig,
        probe: (n) => n === 1 ? Effect.never : Effect.void,
      });
      const supervisor = yield* EnvironmentSupervisor.make(RELAY_ENTRY, { initiallyDesired: true }).pipe(Effect.provide(harness.dependencies));
      yield* awaitState(supervisor.state, (s) => s.phase === "connected");
      yield* harness.wake("application-active-long");
      yield* TestClock.adjust("5999 millis");
      expect(yield* Ref.get(harness.prepareCount)).toBe(1);
      yield* TestClock.adjust("1001 millis");
      expect(yield* Ref.get(harness.prepareCount)).toBe(2);
      expect(yield* Ref.get(harness.releaseCount)).toBe(1);
      expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "connected", generation: 2});
    }).pipe(Effect.provide(TestClock.layer())),
  );

  for (const [name, option] of [
    ["absent", {}], ["disabled", {keepsSession: () => false}],
    ["another host", {keepsSession: (id: string) => id === "environment-2"}],
  ] as const) {
    it.effect(`keeps the original fast replacement policy if keep-session is ${name}`, () =>
      Effect.gen(function* () {
        const harness = yield* makeHarness({
          ...option, prepare: forTarget, checkHost: answered, initialConfig: probeConfig,
          probe: () => Effect.never,
        });
        const supervisor = yield* EnvironmentSupervisor.make(RELAY_ENTRY, { initiallyDesired: true }).pipe(Effect.provide(harness.dependencies));
        yield* awaitState(supervisor.state, (s) => s.phase === "connected");
        yield* harness.wake("application-active-probe");
        yield* TestClock.adjust("149 millis");
        expect(yield* Ref.get(harness.prepareCount)).toBe(1);
        yield* TestClock.adjust("2 millis");
        expect(yield* Ref.get(harness.prepareCount)).toBe(2);
        expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "connected", generation: 2});
      }).pipe(Effect.provide(TestClock.layer())),
    );
  }
  for (const mode of ["stale", "wake", "disabled", "network-back"] as const) {
    it.effect(`honors a missed online signal and respects disable (${mode})`, () =>
      Effect.gen(function* () {
        let enrolled = true;
        const harness = yield* makeHarness({
          keepsSession: (id) => enrolled && keepsSession(id), prepare: forTarget,
        });
        const supervisor = yield* EnvironmentSupervisor.make(RELAY_ENTRY, { initiallyDesired: true }).pipe(Effect.provide(harness.dependencies));
        yield* awaitState(supervisor.state, (s) => s.phase === "connected");
        yield* harness.setNetworkStatus("offline");
        yield* TestClock.adjust("10 millis");
        yield* harness.closeLatestSession();
        yield* TestClock.adjust("1 second");
        expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "offline"});
        expect(yield* Ref.get(harness.prepareCount)).toBe(1);
        if (mode === "disabled") enrolled = false;
        if (mode === "network-back") yield* harness.setNetworkStatus("online");
        if (mode === "wake") yield* harness.wake("application-active-long");
        if (mode === "disabled" || mode === "stale") {
          yield* TestClock.adjust("58 seconds");
          expect(yield* Ref.get(harness.prepareCount)).toBe(1);
        }
        yield* TestClock.adjust("2 seconds");
        if (mode === "disabled") {
          expect(yield* Ref.get(harness.prepareCount)).toBe(1);
          expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "offline"});
        } else {
          expect(yield* Ref.get(harness.prepareCount)).toBe(2);
          expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "connected", generation: 2});
        }
      }).pipe(Effect.provide(TestClock.layer())),
    );
  }

  it.effect("keeps a single live socket through repeated short/long returns", () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness({
        keepsSession, prepare: forTarget, checkHost: answered, initialConfig: probeConfig,
        probe: () => Effect.sleep("2 seconds"),
      });
      const supervisor = yield* EnvironmentSupervisor.make(LAN_ENTRY, { initiallyDesired: true }).pipe(Effect.provide(harness.dependencies));
      yield* awaitState(supervisor.state, (s) => s.phase === "connected");
      for (let n = 1; n <= 10; n++) {
        yield* harness.wake(n % 2 === 1 ? "application-active-long" : "application-active-probe");
        yield* TestClock.adjust("2100 millis");
        expect(yield* Ref.get(harness.prepareCount)).toBe(1);
        expect(yield* SubscriptionRef.get(supervisor.state)).toMatchObject({phase: "connected", generation: 1, confirmedResumes: n});
      }
    }).pipe(Effect.provide(TestClock.layer())),
  );
});
