"use strict";

function principalTangent(k=1) {
  const bound=Math.PI/(2*Math.abs(k));
  if(!Number.isFinite(bound*3) || bound===0) throw Error("当前正切分支超出绘图范围，请调整系数。");
  const size=Math.max(4.4,bound*1.3), extent=[-size,size];
  const denominator=2*Math.abs(k);
  const edge=denominator===1?"π":"π/"+fmt(denominator);
  const interval="(−"+edge+", "+edge+")";
  const inverse=t=>Math.atan(t)/k;
  const curveName=k===1?"tan x":"tan("+fmt(k)+"x)";
  const inverseName=k===1?"arctan x":"arctan(x) / "+fmt(k);
  const pair=(x,y)=>"("+fmt(x)+", "+fmt(y)+")";
  return {
    domain:[-bound,bound], openDomain:true,
    title:"正切与反正切",
    question:"当 t = 1 时，观察两个点的坐标。把 t 调成负数，它们怎样移动？",
    observation:curveName+" 在 "+interval+" 上严格单调，取遍所有实数。反函数的定义域是全体实数，值域是 "+interval+"。",
    caption:"角度以弧度计。竖直渐近线 x = ±"+edge+" 对应水平渐近线 y = ±"+edge+"。",
    bounds:{x:extent,y:extent,step:[Math.max(1,Math.round(size/5)),Math.max(1,Math.round(size/5))],equalScale:true},
    legend:[swatch(curveName,colors.purple),swatch(inverseName,colors.teal,"dash"),swatch("y = x",colors.amber,"dash")],
    formula:()=>"f(x) = "+curveName+"，f⁻¹(x) = "+inverseName,
    ranges:[{key:"t",label:"反函数的输入 t",min:-4,max:4,step:.05,initial:1,digits:2}],
    readings({t}) {
      const angle=inverse(t);
      return [["正切上的点",pair(angle,t)],["反正切上的点",pair(t,angle)],["反函数定义域","ℝ"],["反函数值域",interval]];
    },
    draw(plot,{t}) {
      const [min,max]=extent;
      for(const s of [-bound,bound]) {
        plot.segment(s,min,s,max,"#a593cd",[2,5]);
        plot.segment(min,s,max,s,"#78a89f",[2,5]);
      }
      plot.segment(min,min,max,max,colors.amber,[4,5]);
      // Parameterize by the visible output, never evaluating tan at a pole.
      plot.curve(inverse,colors.purple,[],extent,true);
      plot.curve(inverse,colors.teal,[7,4],extent);
      const a=inverse(t);
      plot.segment(a,t,t,a,colors.ink,[2,4]);
      plot.dot(a,t,colors.purple,6);
      plot.dot(t,a,colors.teal,4);
    }
  };
}

// Locate two preimages on adjacent sampled monotone runs. Refine their
// coordinates against the expression before using them as a counterexample.
function levelWitness(f, samples) {
  const runs = [];
  let start = 0, direction = 0;
  for (let i = 1; i < samples.length; i++) {
    const next = Math.sign(samples[i].y - samples[i-1].y);
    if (!next) continue;
    if (direction && next !== direction) {
      runs.push([samples[start], samples[i-1]]);
      start = i-1;
    }
    direction = next;
  }
  if (!direction) {
    const first = samples[0], last = samples.at(-1);
    return {level:first.y, xs:[first.x,last.x], branches:[]};
  }
  runs.push([samples[start], samples.at(-1)]);
  for (let i = 1; i < runs.length; i++) {
    const [left,turn] = runs[i-1], [,right] = runs[i];
    const level = turn.y + Math.sign(left.y-turn.y) *
      Math.min(Math.abs(left.y-turn.y),Math.abs(right.y-turn.y))/2;
    function solve(a,b) {
      let low=a.x, high=b.x;
      for (let k=0;k<56;k++) {
        const mid=low/2+high/2, y=f(mid);
        if (!Number.isFinite(y)) return NaN;
        if (y === level) return mid;
        if ((y < level) === (a.y < b.y)) low=mid; else high=mid;
      }
      return low/2+high/2;
    }
    const xs=[solve(left,turn),solve(turn,right)];
    if (!(xs[0]<xs[1]) || !xs.every(x=>Math.abs(f(x)-level)<=1e-10*Math.max(1,Math.abs(level)))) continue;
    // Stop one sampling step inside estimated extrema, so rounding a
    // sampled turning point cannot extend a suggested branch past it.
    const dx=(samples.at(-1).x-samples[0].x)/(samples.length-1);
    const branches=[[left.x+(i>1?dx:0),turn.x-dx],[turn.x+dx,right.x-(i<runs.length-1?dx:0)]];
    return {level,xs,branches:branches.every(([a,b])=>a<b)?branches:[]};
  }
  throw Error("当前取样无法确认一对等高点。请缩小到连续且严格单调的区间后重试。");
}

function inverseCounterexample(f,samples,bounds,square,pair) {
  const lo=samples[0].x, hi=samples.at(-1).x;
  let witness;
  if (square && lo<0 && hi>0) {
    const radius=Math.min(-lo,hi)/2;
    witness={level:radius*radius,xs:[-radius,radius],branches:[[lo,0],[0,hi]]};
  } else {
    witness=levelWitness(f,samples);
  }
  const {level,xs,branches}=witness;
  const shown=fmt(level);
  const swapped=side=>side==="after";
  return {
    domain:[lo,hi], bounds, branches, ranges:[],
    title:"同一个输出，能倒推出哪个输入？",
    question:"先看水平线和曲线的交点，再点击「交换坐标」。同一个横坐标会对应几个纵坐标？",
    caption:"紫色为原图，青色虚线为交换后的图像。两个标记点展示同一输出对应的两个输入。",
    observation:branches.length?"交换后，同一个输入对应两个不同的输出，整个区间上没有反函数。选择一个单调分支，再看反函数图像。":"交换后，同一个输入对应两个不同的输出，因此整个区间上没有反函数。可修改函数或定义区间继续探索。",
    choices:{key:"side",label:"观察步骤",options:[["before","观察水平线"],["after","交换坐标"]],initial:"before"},
    legend:[swatch("原图",colors.purple),swatch("交换后的图像",colors.teal,"dash"),swatch("检验线",colors.amber,"dash")],
    formula:({side})=>swapped(side)?"x = "+shown+"，y = "+fmt(xs[0])+" 或 "+fmt(xs[1]):"f("+fmt(xs[0])+") ≈ f("+fmt(xs[1])+") ≈ "+shown,
    readings:({side})=>xs.map((x,i)=>[i?"点 B":"点 A",swapped(side)?pair(level,x):pair(x,level)]),
    draw(plot,{side}) {
      const reflect=swapped(side), [min,max]=bounds.x;
      plot.curve(f,reflect?colors.teal:colors.purple,reflect?[7,4]:[],[lo,hi],reflect);
      if (reflect) plot.segment(level,min,level,max,colors.amber,[4,4],2);
      else plot.segment(min,level,max,level,colors.amber,[4,4],2);
      xs.forEach((x,i)=>{
        const a=reflect?level:x,b=reflect?x:level;
        plot.dot(a,b,colors.ink,5);
        plot.label(a,b,(i?"B ":"A ")+pair(a,b),i===0);
      });
    }
  };
}

function inverseExperiment(evaluate, lo, hi, square = false) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo >= hi) {
    throw Error("请输入两个有限端点，并让左端点小于右端点。");
  }
  const f = x => evaluate(x)[0];
  const first = f(lo), last = f(hi);
  const direction = Math.sign(last - first);
  const argument = fraction => (1 - fraction) * lo + fraction * hi;
  let previous = first;
  let monotone = true;
  const samples = [];
  for (let i = 0; i <= 512; i++) {
    const x = argument(i / 512);
    const [y, slope] = evaluate(x, 1);
    if (!Number.isFinite(y)) {
      throw Error("区间内有取样点无定义，请调整端点，例如 ln(x) 可选 [0.1, 2]。");
    }
    if (!direction || (i && direction * (y - previous) <= 0) || direction * slope < 0) {
      monotone = false;
    }
    previous = y;
    samples.push({x,y});
  }
  const ys = samples.map(point => point.y);
  const low = Math.min(0,lo,...ys), high = Math.max(0,hi,...ys);
  const span = high - low, padding = span * 0.09;
  const magnitude = 10 ** Math.floor(Math.log10(span / 5));
  const step = magnitude * Math.max(1, Math.round(span / (5*magnitude)));
  const extent = [low-padding, high+padding];
  if (!(step > 0) || !Number.isFinite(step) || !extent.every(Number.isFinite)) {
    throw Error("当前取值超出绘图精度，请调整函数或定义区间。");
  }
  const interval = (a,b) => "[" + fmt(a) + ", " + fmt(b) + "]";
  const pair = (a,b) => "(" + fmt(a) + ", " + fmt(b) + ")";
  const bounds = {x:extent,y:extent,step:[step,step],equalScale:true};
  if (!monotone) {
    return inverseCounterexample(f, samples, bounds, square, pair);
  }
  return {
    domain: [lo,hi],
    title: "交换坐标，看见反函数",
    question: "在原曲线上移动一点。交换它的横、纵坐标后，对应点落在哪里？",
    observation: "函数在所选区间上严格单调时，每个输出值只对应一个输入值。交换坐标后，原函数的值域成为反函数的定义域。",
    caption: square ? "拖动滑块，两点的连线被 y = x 垂直平分；两点重合时，它们落在对称轴上。" : "青色曲线由交换坐标绘成。自定义函数采用数值取样检查单调性，请选取连续且严格单调的区间。",
    ranges: [{key:"position",label:"取样点在区间中的位置（%）",min:0,max:100,step:1,initial:75,digits:0}],
    bounds,
    legend: [swatch("原函数",colors.purple),swatch("反函数",colors.teal,"dash"),swatch("y = x",colors.amber,"dash")],
    formula: () => square ? "f(x) = x²， f⁻¹(x) = " + (hi <= 0 ? "−√x" : "√x") : "f(a) = b ⇔ f⁻¹(b) = a",
    readings({position}) {
      const a = argument(position / 100), b = f(a);
      return [["原函数上的点",pair(a,b)],["反函数上的点",pair(b,a)],["原函数定义域",interval(lo,hi)],
        ["反函数定义域",interval(Math.min(first,last),Math.max(first,last))]];
    },
    draw(plot,{position}) {
      plot.segment(extent[0],extent[0],extent[1],extent[1],colors.amber,[3,5]);
      plot.curve(f,colors.purple,[],[lo,hi]);
      plot.curve(f,colors.teal,[7,4],[lo,hi],true);
      const a = argument(position / 100), b = f(a);
      if (Number.isFinite(b)) {
        plot.segment(a,b,b,a,colors.ink,[2,4]);
        plot.dot(a,b,colors.purple,6);
        plot.dot(b,a,colors.teal,4);
      }
    }
  };
}
