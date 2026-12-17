// Kylin keeps case and literal backslashes in names.
const mfPaths = {
  os: "linux",
  roots: [{name:"根目录 /",fullPath:"/"}],
  valid: path => /^\/(?!\/)/.test(path),
  split: path => path.split("/"),
  key: path => path.replace(/\/+$/, "") || "/",
  isRoot: path => path === "/",
  browse: path => path.replace(/\/+$/, "") + "/",
  picker: () => "",
  parent(dir) {
    const path = this.key(dir)
    return path === "/" ? "" : path.slice(0, path.lastIndexOf("/")) || "/"
  }
}
