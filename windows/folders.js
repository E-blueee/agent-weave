// Keep original spelling for T3. Normalize only for Windows path comparisons.
const mfPaths = {
  os: "windows",
  roots: ["C", "D"].map(d => ({name:d+" 盘",fullPath:d+":\\"})),
  valid: path => /^[a-z]:[\\/]/i.test(path),
  split: path => path.split(/[\\/]/),
  key: path => path.replaceAll("/", "\\").replace(/\\+$/, "").toLowerCase(),
  isRoot: path => /^[a-z]:[\\/]*$/i.test(path),
  browse: path => path.replace(/[\\/]+$/, "") + "\\",
  picker: dir => dir ? dir[0].toUpperCase() : "",
  parent(dir) {
    const path = dir.replaceAll("/", "\\").replace(/\\+$/, "")
    const i = path.lastIndexOf("\\")
    return i < 0 ? "" : path.slice(0, i === 2 ? 3 : i)
  }
}
