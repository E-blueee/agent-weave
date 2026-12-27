"""Build and replay AWD1 patches against the exact signed APK bytes (Python 3.8+)."""
from contextlib import contextmanager
import gzip
import hashlib
import io
import mmap
from pathlib import Path
import struct
import zlib


MAX_SIZE = 240 * 1024**2
MAX_COMMANDS = 1_000_000
BLOCK = 64 * 1024
ANCHOR = 32
HEADER = struct.Struct('>4s32s32sII')
COPY, ADD, END = b'\x01', b'\x02', b'\x00'


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(BLOCK), b''):
            digest.update(block)
    return digest.hexdigest()


@contextmanager
def _image(path):
    with path.open('rb') as file:
        if not 0 < file.seek(0, 2) <= MAX_SIZE:
            raise ValueError('Unexpected APK size')
        with mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_READ) as image:
            yield image


def _match_length(old, new, src, pos):
    """Extend an exact anchor in blocks, bisecting only the first mismatch."""
    end = min(len(old) - src, len(new) - pos)
    n = ANCHOR
    stride = 256
    while n < end:
        high = min(end, n + stride)
        if old[src+n:src+high] == new[pos+n:pos+high]:
            n = high
            stride = min(BLOCK, stride * 16)
            continue
        while high - n > 1:
            mid = (high + n) // 2
            if old[src+n:src+mid] == new[pos+n:pos+mid]:
                n = mid
            else:
                high = mid
        break
    return n


def _commands(old, new):
    """Reuse long runs even when preceding ZIP entries change size.

    Try the last displacement first. Probe nearby bytes for small edits,
    then sample wider windows sparsely through changed compressed entries.
    Misses cost only patch size, never correctness. No whole-APK index.
    """
    start = pos = shift = count = 0
    while pos + ANCHOR <= len(new) and count + 2 < MAX_COMMANDS:
        key = new[pos:pos+ANCHOR]
        src = pos + shift
        if old[src:src+ANCHOR] != key:
            gap = pos - start
            radius = 2048
            if gap and gap % 8192 == 0:
                radius = 2**21 if gap % BLOCK == 0 else 2**18
            src = old.find(key, max(0, src - radius), src + radius + ANCHOR)
            if src < 0:
                pos += ANCHOR if gap < 512 else 512
                continue
        if start < pos:
            yield ADD, start, pos - start
            count += 1
        length = _match_length(old, new, src, pos)
        yield COPY, src, length
        count += 1
        shift = src - pos
        pos += length
        start = pos
    if start < len(new):
        yield ADD, start, len(new) - start


def _write(old, new, out):
    out.write(HEADER.pack(b'AWD1', hashlib.sha256(old).digest(), hashlib.sha256(new).digest(),
                          len(old), len(new)))
    for opcode, offset, length in _commands(old, new):
        if opcode == COPY:
            out.write(COPY + struct.pack('>II', offset, length))
        else:
            out.write(ADD + struct.pack('>I', length))
            for i in range(offset, offset + length, BLOCK):
                out.write(new[i:min(i + BLOCK, offset + length)])
    out.write(END)


class _SingleGzip(io.RawIOBase):
    """Bound decompression and reject extra gzip members or trailing bytes."""
    def __init__(self, source):
        self.source = source
        self.decoder = zlib.decompressobj(16 + zlib.MAX_WBITS)

    def readable(self):
        return True

    def readinto(self, buf):
        while not self.decoder.eof:
            chunk = self.decoder.unconsumed_tail or self.source.read(BLOCK)
            if not chunk:
                raise ValueError('Truncated gzip stream')
            try:
                data = self.decoder.decompress(chunk, len(buf))
            except zlib.error as error:
                raise ValueError('Invalid gzip stream') from error
            if data:
                buf[:len(data)] = data
                return len(data)
        if self.decoder.unused_data or self.source.read(1):
            raise ValueError('Trailing gzip data')
        return 0


def _replay(old, new, stream):
    def read(n):
        data = stream.read(n)
        if len(data) != n:
            raise ValueError('Truncated AWD1 patch')
        return data

    magic, base, target, before, after = HEADER.unpack(read(HEADER.size))
    if (magic != b'AWD1' or (before, after) != (len(old), len(new))
            or base != hashlib.sha256(old).digest()):
        raise ValueError('AWD1 header or base mismatch')
    digest = hashlib.sha256()
    pos = 0
    for count in range(MAX_COMMANDS + 1):
        opcode = read(1)
        if opcode == END:
            break
        if opcode not in (COPY, ADD) or count == MAX_COMMANDS:
            raise ValueError('Invalid or excessive AWD1 commands')
        src = int.from_bytes(read(4), 'big') if opcode == COPY else 0
        length = int.from_bytes(read(4), 'big')
        if not 0 < length <= after - pos or (opcode == COPY and src + length > before):
            raise ValueError('Invalid AWD1 range')
        for i in range(0, length, BLOCK):
            size = min(BLOCK, length - i)
            data = old[src+i:src+i+size] if opcode == COPY else read(size)
            if data != new[pos:pos+size]:
                raise ValueError('Reconstructed APK differs from signed APK')
            digest.update(data)
            pos += size
    if stream.read(1) or pos != after or digest.digest() != target:
        raise ValueError('Invalid AWD1 end or target hash')


def verify(previous: Path, apk: Path, patch: Path) -> None:
    """Replay with bounded buffers, checking every byte and both SHA-256 digests."""
    with _image(previous) as old, _image(apk) as new, patch.open('rb') as f:
        with io.BufferedReader(_SingleGzip(f), BLOCK) as stream:
            _replay(old, new, stream)


def create(previous: Path, apk: Path, output: Path) -> None:
    """Write and verify a new patch. Never overwrite an existing file."""
    file = output.open('xb')
    try:
        with file, _image(previous) as old, _image(apk) as new:
            with gzip.GzipFile(filename='', fileobj=file, mode='wb', mtime=0, compresslevel=6) as out:
                _write(old, new, out)
        verify(previous, apk, output)
    except BaseException:
        output.unlink(missing_ok=True)
        raise
