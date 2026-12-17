function nativeOptions(drive) {
  if (drive !== "") throw Error("Invalid folder picker request")
  return {properties: ["openDirectory", "multiSelections"]}
}
