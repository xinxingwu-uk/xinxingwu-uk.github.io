// COS533 Lab 09 | Which pickup line?
// Use the absolute distance to each center. Each café contributes five waits at offsets −r, −r/2, 0, r/2 and r. Assign ties to A and count every tie.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: accuracy, errors, ties.

function solve({a,b,r}) {
  let errors=0,ties=0;
  for (const [actual,center] of [["A",a],["B",b]]) {
    for (const offset of [-r,-r/2,0,r/2,r]) {
      const wait=center+offset;
      const da=Math.abs(wait-a), db=todo("Find the absolute distance from wait to b.");
      if (da===db) ties++;
      const guess=todo("Choose A on a tie or when A is closer.");
      if (guess!==actual) errors++;
    }
  }
  return {accuracy:100-errors*10,errors,ties};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
