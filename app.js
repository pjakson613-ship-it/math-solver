const problemEl=document.querySelector("#problem");
const styleEl=document.querySelector("#style");
const solveBtn=document.querySelector("#solve");
const errorEl=document.querySelector("#error");
const resultEl=document.querySelector("#result");
const stepsEl=document.querySelector("#steps");
const answerEl=document.querySelector("#answer");
const photoEl=document.querySelector("#photo");
const previewEl=document.querySelector("#photo-preview");
const previewImage=document.querySelector("#preview-image");
let currentSteps=[];

function tokenize(input){
  const s=input.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/\s+/g,"");
  const tokens=s.match(/\d+(?:\.\d+)?|[a-zA-Z]|[()+\-*/^=]/g);
  if(!tokens||tokens.join("")!==s)throw Error("I couldn't read that expression. Check the symbols and try again.");
  return tokens;
}
function parseLinear(tokens){
  let i=0;
  const peek=()=>tokens[i];
  const eat=()=>tokens[i++];
  function primary(){
    if(peek()==="+"){eat();return primary()}
    if(peek()==="-"){eat();const v=primary();return {a:-v.a,b:-v.b}}
    if(peek()==="("){eat();const v=expr();if(eat()!==")")throw Error("Missing closing bracket.");return v}
    const t=eat();
    if(t===undefined)throw Error("The expression looks incomplete.");
    if(/^[a-zA-Z]$/.test(t))return {a:1,b:0};
    if(/^\d/.test(t))return {a:0,b:Number(t)};
    throw Error("I couldn't understand that part of the expression.");
  }
  function power(){let v=primary();if(peek()==="^"){eat();const e=primary();if(e.a!==0||!Number.isInteger(e.b)||e.b!==1)throw Error("This first version supports only linear equations (power 1).");}return v}
  function term(){
    let v=power();
    while(true){
      let op=peek();
      const implicit=op!==undefined&&(/^[a-zA-Z]$/.test(op)||op==="(");
      if(op==="*"||op==="/"){eat()}else if(implicit){op="*"}else break;
      const r=power();
      if(op==="*"){
        if(v.a!==0&&r.a!==0)throw Error("This first version supports linear equations, not products of variables.");
        v={a:v.a*r.b+r.a*v.b,b:v.b*r.b};
      }else{
        if(r.a!==0||r.b===0)throw Error("Division by a variable or zero isn't supported yet.");
        v={a:v.a/r.b,b:v.b/r.b};
      }
    }
    return v;
  }
  function expr(){let v=term();while(peek()==="+"||peek()==="-"){const op=eat(),r=term(),sign=op==="+"?1:-1;v={a:v.a+sign*r.a,b:v.b+sign*r.b}}return v}
  const value=expr();if(i!==tokens.length)throw Error("There is an extra or unsupported symbol.");return value;
}
function format(n){if(Math.abs(n)<1e-10)n=0;return Number(n.toFixed(8)).toString()}
function addStep(title,description,math){currentSteps.push({title,description,math})}
function solve(){
  const raw=problemEl.value.trim();
  if(!raw)throw Error("Type a math problem first.");
  if((raw.match(/=/g)||[]).length>1)throw Error("Please enter one equation at a time.");
  currentSteps=[];
  if(raw.includes("=")){
    const [left,right]=raw.split("=");
    if(!left.trim()||!right.trim())throw Error("Complete both sides of the equation.");
    const L=parseLinear(tokenize(left)),R=parseLinear(tokenize(right));
    const a=L.a-R.a,b=L.b-R.b;
    if(Math.abs(a)<1e-10){
      if(Math.abs(b)<1e-10){addStep("Compare both sides","Both sides are equal for every value of x.","0 = 0");return {answer:"Infinitely many solutions",steps:currentSteps}}
      addStep("Compare both sides","The variable terms cancel, leaving a false statement.","0 = "+format(-b));return {answer:"No solution",steps:currentSteps}
    }
    addStep("Collect the variable terms","Move everything to the left so the equation has the form ax + b = 0.",format(a)+"x + ("+format(b)+") = 0");
    addStep("Move the constant","Add the opposite of the constant to both sides.",format(a)+"x = "+format(-b));
    addStep("Divide by the coefficient","Divide both sides by "+format(a)+" to isolate x.","x = "+format(-b)+" ÷ "+format(a));
    const x=-b/a;
    if(styleEl.value==="detailed"||styleEl.value==="teacher")addStep("Check the result","Substitute x = "+format(x)+" into the original equation to verify both sides match.","x = "+format(x));
    return {answer:"x = "+format(x),steps:currentSteps}
  }
  const v=parseLinear(tokenize(raw));
  if(Math.abs(v.a)>1e-10)throw Error("For a variable problem, include an equals sign, like 2x + 5 = 15.");
  addStep("Read the expression","Follow the order of operations: brackets, powers, multiplication/division, then addition/subtraction.",raw);
  addStep("Calculate","Evaluate the expression.",""+format(v.b));
  return {answer:format(v.b),steps:currentSteps}
}
function render(out){
  stepsEl.innerHTML="";
  out.steps.forEach((s,index)=>{const card=document.createElement("article");card.className="step";const n=document.createElement("div");n.className="step-num";n.textContent="STEP "+(index+1)+" · "+s.title.toUpperCase();const p=document.createElement("p");p.textContent=s.description;const m=document.createElement("div");m.className="math-line";m.textContent=s.math;card.append(n,p,m);stepsEl.append(card)});
  answerEl.innerHTML="<small>FINAL ANSWER</small><strong></strong>";answerEl.querySelector("strong").textContent=out.answer;resultEl.hidden=false;
}
solveBtn.addEventListener("click",()=>{errorEl.hidden=true;try{render(solve())}catch(e){errorEl.textContent=e.message;errorEl.hidden=false;resultEl.hidden=true}});
problemEl.addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){solveBtn.click()}});
photoEl.addEventListener("change",()=>{const file=photoEl.files&&photoEl.files[0];if(!file)return;previewImage.src=URL.createObjectURL(file);previewEl.hidden=false});
document.querySelector("#remove-photo").addEventListener("click",()=>{photoEl.value="";previewImage.removeAttribute("src");previewEl.hidden=true});
document.querySelector("#copy").addEventListener("click",async()=>{const text=currentSteps.map((s,i)=>"Step "+(i+1)+": "+s.description+"\n"+s.math).join("\n\n")+"\n\nAnswer: "+(answerEl.querySelector("strong")?.textContent||"");try{await navigator.clipboard.writeText(text);document.querySelector("#copy").textContent="Copied!"}catch{document.querySelector("#copy").textContent="Copy unavailable"}});
