// COS533 Lab 07 | A suspiciously good score
// Predict A for lengths below the cutoff and B otherwise. Count correct labels and divide by each class size to report recall as a percentage. Use only the supplied synthetic lengths.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: accuracy, recallA, recallB.

function solve({group,cut}) {
  const lengths = group==="Length matched" ? [6,8,12,14,6,8,12,14] : [6,7,8,9,11,12,13,14];
  const labels = group==="Reversed labels" ? "BBBBAAAA" : "AAAABBBB";
  const hits={A:0,B:0}, count={A:0,B:0};
  lengths.forEach((length,i)=>{
    const actual=labels[i];
    const guess=todo("Predict A below the cutoff and B otherwise.");
    count[actual]++;
    if (guess===actual) hits[actual]++;
  });
  const recall=k=>todo("Convert correct predictions for class k to a percentage of its true count.");
  return {accuracy:100*(hits.A+hits.B)/labels.length,recallA:recall("A"),recallB:recall("B")};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
