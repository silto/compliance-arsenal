// The same projection is used for preview and the file selected by the operator.
export function partsList(rows) {
  return JSON.stringify(rows.filter(row => row.selected === true).map(({code, count}) => ({code, count})));
}
