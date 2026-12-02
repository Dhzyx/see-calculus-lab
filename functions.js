"use strict";

// Parse a small mathematical grammar. Evaluate truncated power series so
// derivatives and Taylor coefficients use the same expression as the graph.
function compileFunction(source) {
  const superscripts = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const input = source.trim().replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, group =>
    "^(" + [...group].map(c => c === "⁻" ? "-" : superscripts.indexOf(c)).join("") + ")")
    .normalize("NFKC").toLowerCase().replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/, "")
    .replaceAll("π", "pi").replaceAll("−", "-").replaceAll("×", "*").replaceAll("÷", "/")
    .replaceAll("**", "^").replaceAll("√(", "sqrt(");
  const tokens = input.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[^\s]/gi) || [];
  if (!tokens.length || tokens.length > 85) throw Error("请输入一个较短的函数表达式。");
  let index = 0;
  function sum() {
    let node = product();
    while (["+", "-"].includes(tokens[index])) node = [tokens[index++], node, product()];
    return node;
  }
  function product() {
    let node = unary();
    while (["*", "/"].includes(tokens[index]) || /^[a-z(]/i.test(tokens[index] || "")) {
      const op = ["*", "/"].includes(tokens[index]) ? tokens[index++] : "*";
      node = [op, node, unary()];
    }
    return node;
  }
  function unary() {
    if (tokens[index] === "-") { index++; return ["*", -1, unary()]; }
    if (tokens[index] === "+") { index++; return unary(); }
    let node = atom();
    if (tokens[index] === "^") {
      index++;
      node = ["^", node, unary()];
    }
    return node;
  }
  function grouped() {
    if (tokens[index++] !== "(") throw Error("函数参数请放在括号里，例如 sin(x)。");
    const result = sum();
    if (tokens[index++] !== ")") throw Error("请检查左右括号是否配对。");
    return result;
  }
  function atom() {
    if (tokens[index] === "(") return grouped();
    const token = tokens[index++];
    if (token === "x") return "x";
    if (token === "pi") return Math.PI;
    if (token === "e") return Math.E;
    if (["sin","cos","exp","ln","sqrt","tan","atan","arctan"].includes(token)) {
      const arg = grouped();
      if(token==="sqrt") return ["^",arg,0.5];
      if(token==="arctan") return ["atan",arg];
      return [token,arg];
    }
    if (token && Number.isFinite(Number(token))) return Number(token);
    throw Error("可使用 x、数字、四则运算、整数幂及下方列出的函数。");
  }
  function simplify(node) {
    if (!Array.isArray(node)) return node;
    const [op,...args]=node;
    const [a,b]=args.map(simplify);
    if ((op==="*" || op==="/" || op==="^") && b===1) return a;
    if (op==="*" && a===1) return b;
    if ((op==="+" || op==="-") && b===0) return a;
    if (op==="+" && a===0) return b;
    if (op==="*" && typeof a==="number" && typeof b==="number") return a*b;
    return args.length===1 ? [op,a] : [op,a,b];
  }
  function affine(node) {
    if(node==="x") return [1,0];
    if(typeof node==="number") return [0,node];
    const [op,a,b]=node;
    if(!["+","-","*","/"].includes(op)) return null;
    const left=affine(a), right=affine(b);
    if(!left || !right) return null;
    const [m,c]=left,[n,d]=right;
    if(op==="+") return [m+n,c+d];
    if(op==="-") return [m-n,c-d];
    if(op==="*" && (m===0 || n===0)) return [m*d+n*c,c*d];
    if(op==="/" && n===0 && d!==0) return [m/d,c/d];
    return null;
  }
  const root = simplify(sum());
  if (index !== tokens.length) throw Error("请检查运算符和括号。");
  const evaluateAt = (x, order = 0, tree = root) => {
    const blank = () => Array(order + 1).fill(0);
    function constant(value) { const a = blank(); a[0] = value; return a; }
    function multiply(a,b) {
      return a.map((_,n) => a.slice(0,n+1).reduce((v,t,k) => v+t*b[n-k],0));
    }
    function divide(a,b) {
      const q = blank();
      for (let n=0;n<=order;n++) {
        let v=a[n];
        for (let k=1;k<=n;k++) v-=b[k]*q[n-k];
        q[n]=v/b[0];
      }
      return q;
    }
    function evaluate(node) {
      if (typeof node === "number") return constant(node);
      if (node === "x") { const a=constant(x); if(order) a[1]=1; return a; }
      const [op,left,right]=node, a=evaluate(left);
      if (op === "^") {
        const b=evaluate(right);
        if (!order) return [Math.pow(a[0], b[0])];
        const fixed = b.slice(1).every(v=>v===0);
        if (!(fixed && Number.isSafeInteger(b[0]))) {
          const value=Math.pow(a[0],b[0]);
          if (!(a[0]>0) || !Number.isFinite(value)) return [value,...Array(order).fill(NaN)];
          // For u^v, differentiate exp(v log u) as power series.
          const da=a.map((_,k)=>(k+1)*(a[k+1]??0));
          const dl=divide(da,a);
          const log=a.map((_,k)=>k ? dl[k-1]/k : Math.log(a[0]));
          const exponent=multiply(b,log), result=constant(value);
          for(let n=1;n<=order;n++) for(let k=1;k<=n;k++) result[n]+=k*exponent[k]*result[n-k]/n;
          return result;
        }
        let power=Math.abs(b[0]), result=constant(1), factor=a;
        while(power) {
          if(power%2) result=multiply(result,factor);
          power=Math.floor(power/2);
          if(power) factor=multiply(factor,factor);
        }
        return b[0]<0 ? divide(constant(1),result) : result;
      }
      if (right !== undefined) {
        const b=evaluate(right);
        if(op==="+") return a.map((v,k)=>v+b[k]);
        if(op==="-") return a.map((v,k)=>v-b[k]);
        return op==="*" ? multiply(a,b) : divide(a,b);
      }
      if(op==="ln") {
        const deriv=a.map((_,k)=>(k+1)*(a[k+1]||0));
        const quotient=divide(deriv,a);
        return a.map((_,k)=> k ? quotient[k-1]/k : Math.log(a[0]));
      }
      if(op==="atan") {
        const denominator=multiply(a,a);
        denominator[0]+=1;
        const derivative=divide(a.map((_,k)=>(k+1)*(a[k+1]??0)),denominator);
        return a.map((_,k)=>k ? derivative[k-1]/k : Math.atan(a[0]));
      }
      const sine=constant(Math.sin(a[0])), cosine=constant(Math.cos(a[0])), exponential=constant(Math.exp(a[0]));
      for(let n=1;n<=order;n++) for(let k=1;k<=n;k++) {
        const w=k*a[k]/n;
        sine[n]+=w*cosine[n-k]; cosine[n]-=w*sine[n-k]; exponential[n]+=w*exponential[n-k];
      }
      if(op==="tan") {
        const angle=a[0];
        const poleIndex=Math.round((angle-Math.PI/2)/Math.PI);
        if (angle===Math.PI/2+poleIndex*Math.PI) return Array(order+1).fill(NaN);
        return divide(sine,cosine);
      }
      return op==="sin" ? sine : op==="cos" ? cosine : exponential;
    }
    return evaluate(tree);
  };
  if(root[0]==="tan") {
    const line=affine(root[1]);
    if(line && line[1]===0 && Number.isFinite(line[0]) && line[0]!==0) evaluateAt.frequency=line[0];
  }
  if(root[0]==="/") {
    const line=affine(root[2]);
    if(line && line[0]!==0) {
      const x=-line[1]/line[0];
      const [value,slope]=evaluateAt(x,1,root[1]);
      // A differentiable numerator over a linear denominator gives either
      // a simple pole or a removable hole at the denominator's root.
      if(Number.isFinite(x) && Number.isFinite(value) && Number.isFinite(slope)) {
        evaluateAt.singularity=value===0 ? {x,hole:slope/line[0]} : {x,pole:true};
      }
    }
  }
  return evaluateAt;
}
