// COS533 Lab 11 | One ticket, one entry
// Each plus sign means the supplied authentication check passed. A minus sign means it failed. Complete the reference rule. Return one A for each admission and one R for each rejection.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: suggestion, reference, firstDifference.

function solve({scans}) {
  const events=scans.split(",");
  function simulate(suggestion) {
    const seen=new Set();
    return events.map(token=>{
      const id=token.slice(1), valid=token[0]==="+", fresh=!seen.has(id);
      const accept=todo("Require both valid and fresh.");
      if (suggestion || (todo("For the correct rule, record a ticket only on acceptance."))) seen.add(id);
      return accept ? "A" : "R";
    }).join("");
  }
  const suggestion=simulate(true), reference=simulate(false);
  const i=[...reference].findIndex((letter,j)=>letter!==suggestion[j]);
  return {suggestion,reference,firstDifference:i<0 ? null : i+1};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
