// COS533 Lab 02 | Two-letter luggage tags
// Finish the row-by-column product. Use A = 0 through Z = 25. The starter supplies both matrices and handles the alphabet conversion.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: invertible, decoded, roundTrip.

function solve({tag, key}) {
  const K = key.startsWith("3") ? [[3,3],[2,5]] : [[2,0],[0,1]];
  const H = [[15,17],[20,9]];
  function apply(matrix, [x,y]) {
    return matrix.map(([a,b]) => (todo("Multiply row [a,b] by the column [x,y] and add the two products.")) % 26);
  }
  const invertible = [[1,0],[0,1]].every(v =>
    apply(H,apply(K,v)).join() === v.join());
  if (!invertible) return {invertible, decoded:null, roundTrip:null};
  const letters = v => v.map(n => String.fromCharCode(65+n)).join("");
  const original = apply(H, [...tag].map(c => c.charCodeAt(0)-65));
  return {invertible, decoded:letters(original), roundTrip:letters(apply(K,original))};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
