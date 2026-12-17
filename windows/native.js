function nativeOptions(drive) {
  if (!["C", "D", ""].includes(drive)) throw Error("Invalid folder picker request")
  return {
    ...(drive ? {defaultPath: drive + ":\\"} : {}),
    properties: ["openDirectory", "multiSelections", "dontAddToRecent"]
  }
}
