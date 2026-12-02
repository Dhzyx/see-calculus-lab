"use strict";
const defaults = {limit:"(x^2-1)/(x-1)", derivative:"x^2", integral:"x^2", taylor:"sin(x)", inverse:"x^2"};
const edited = new Map();
const fmt = n => !Number.isFinite(n) ? "无定义" : Number(n.toPrecision(7)).toString();
function customExperiment(key, evaluate) {
  const base=experiments[key], f=x=>evaluate(x)[0];
  const exp={...base, title:{limit:"从两侧靠近同一点", derivative:"比较割线与切线",integral:"用矩形近似定积分",taylor:"在原点展开函数"}[key]};
  const safeDot=(p,x,y,color)=>{if(Number.isFinite(y)) p.dot(x,y,color,5);};
  if(key==="limit") {
    Object.assign(exp,{question:"逐渐减小距离 δ，左右函数值是否趋近同一个数？",caption:"虚线标记两侧取样位置。",observation:"分别比较左右取样值。单点的函数值和附近的变化趋势可以不同。",formula:()=> "x₋ = 1 − δ，x₊ = 1 + δ",legend:base.legend.slice(0,2),
      readings:({d})=>[["左侧 f(1 − δ)",fmt(f(1-d))],["右侧 f(1 + δ)",fmt(f(1+d))],["f(1)",fmt(f(1))]],
      draw(p,{d}){p.curve(f,colors.purple); for(const x of [1-d,1+d]) if(Number.isFinite(f(x))) {p.segment(x,0,x,f(x),colors.teal,[3,4]); safeDot(p,x,f(x),colors.teal);} }
    });
  } else if(key==="derivative") {
    const slopes=(a,h)=>[evaluate(a,1)[1],h ? (f(a+h)-f(a))/h : NaN];
    Object.assign(exp,{question:"改变切点和位移，割线斜率怎样逼近导数？",observation:"固定切点，分别从两侧缩小位移，比较割线斜率和切线斜率。",formula:({h})=>h ? "k = [f(a + h) − f(a)] / h" : "k = f′(a)",
      readings:({a,h})=>[["f(a)",fmt(f(a))],["割线斜率",h ? fmt(slopes(a,h)[1]) : "两点重合"],["切线斜率",Number.isFinite(f(a)) ? fmt(slopes(a,h)[0]) : "无定义"]],
      draw(p,{a,h}) {p.curve(f,colors.purple); const [t,s]=slopes(a,h); p.curve(x=>f(a)+t*(x-a),colors.teal); if(h) p.curve(x=>f(a)+s*(x-a),colors.amber,[6,5]); safeDot(p,a+h,f(a+h),colors.amber); safeDot(p,a,f(a),colors.teal);}
    });
  } else if(key==="integral") {
    const sum=(n,right)=>Array.from({length:n},(_,i)=>f((i+right)/n)/n).reduce((a,b)=>a+b,0);
    Object.assign(exp,{question:"在 [0, 1] 上加密分割，两种端点取样的结果如何变化？",observation:"横轴下方的矩形贡献负值。比较左右端点的估计，再增加分割数。",legend:[swatch("函数",colors.purple),base.legend[1]],formula:()=>"Sₙ = Σ f(xᵢ*) Δx",
      readings:({n,endpoint})=>[["矩形宽度",fmt(1/n)],["左端点估计",fmt(sum(n,0))],["右端点估计",fmt(sum(n,1))],["当前面积和",fmt(sum(n,Number(endpoint==="right")))]],
      draw(p,{n,endpoint}){for(let i=0;i<n;i++){const y=f((i+Number(endpoint==="right"))/n); if(Number.isFinite(y)) p.rectangle(i/n,(i+1)/n,y);} p.curve(f,colors.purple,[],[0,1]);}
    });
  } else {
    const coeff=evaluate(0,7);
    if(!coeff.every(Number.isFinite)) throw Error("泰勒实验需要在 x = 0 处有定义且可展开的函数。");
    const poly=(x,n)=>coeff.slice(0,n+1).reduceRight((s,c)=>s*x+c,0);
    Object.assign(exp,{question:"改变阶数和取样点，多项式与原函数之间相差多少？",observation:"在同一横坐标比较函数值与多项式值，再改变与展开点的距离。",legend:[swatch("函数",colors.purple),base.legend[1]],
      formula:({degree})=>"P<sub>"+degree+"</sub>(x) = "+coeff.slice(0,degree+1).map((c,k)=>c ? fmt(c)+(k?"x"+(k>1?"<sup>"+k+"</sup>":""):"") : "").filter(Boolean).join(" + ").replaceAll("+ -","− ").replace(/= $/,"= 0"),
      readings:({x,degree})=>[["函数值",fmt(f(x))],["多项式值",fmt(poly(x,degree))],["绝对误差",fmt(Math.abs(f(x)-poly(x,degree)))]],
      draw(p,{x,degree}){p.curve(f,colors.purple); p.curve(v=>poly(v,degree),colors.teal,[6,5]); safeDot(p,x,poly(x,degree),colors.teal); safeDot(p,x,f(x),colors.purple);}
    });
  }
  const [lo,hi]=key==="integral"?[0,1]:base.bounds.x;
  const singular=evaluate.singularity;
  if(singular && singular.x>=lo && singular.x<=hi) {
    if(key==="limit" && Number.isFinite(singular.hole)) {
      const draw=exp.draw;
      exp.draw=(plot,values)=>{
        draw(plot,values);
        plot.dot(singular.x,singular.hole,colors.purple,6,true);
      };
      exp.legend=[...exp.legend,swatch("空心点",colors.purple,"ring")];
      exp.caption="空心点表示此处函数无定义。沿曲线靠近它，可以观察附近函数值的变化。";
    }
    if(key==="integral" && singular.pole) {
      const location=fmt(singular.x);
      exp.observation="x = "+location+" 处有一阶极点。靠近极点一侧的积分发散，因此整个区间的反常积分发散。避开奇点取样仍可能得到有限的矩形和。";
      exp.caption="虚线标出奇点 x = "+location+"。当前面积和只描述本次矩形取样。";
      exp.legend=[...exp.legend,swatch("奇点",colors.amber,"dash")];
      const draw=exp.draw, readings=exp.readings;
      exp.draw=(plot,values)=>{
        draw(plot,values);
        plot.segment(singular.x,exp.bounds.y[0],singular.x,exp.bounds.y[1],colors.amber,[4,4],2);
      };
      exp.readings=values=>[...readings(values),["反常积分","发散"]];
    }
  }
  const samples=Array.from({length:513},(_,i)=>f(lo+(hi-lo)*i/512)).filter(Number.isFinite).sort((a,b)=>a-b);
  if(!samples.length) throw Error("函数在当前图形范围内没有可显示的实数值。");
  const innerLow=samples[Math.floor((samples.length-1)*.02)], innerHigh=samples[Math.ceil((samples.length-1)*.98)];
  const spread=innerHigh-innerLow;
  let low=samples[0], high=samples.at(-1);
  // Keep the full range of ordinary curves. An isolated near-pole sample
  // should not flatten the visible parts on both sides of an asymptote.
  if(spread>0) {
    low=Math.max(low,innerLow-5*spread);
    high=Math.min(high,innerHigh+5*spread);
  }
  const span=high-low || Math.abs(low)*.25 || 1;
  const step=10**Math.floor(Math.log10(span/4));
  const padding=Math.max(span*.12,Math.max(Math.abs(low),Math.abs(high))*Number.EPSILON*8);
  if(!Number.isFinite(span)||!step||!Number.isFinite(high+padding)||!Number.isFinite(low-padding)) throw Error("函数值超出绘图精度，请调整表达式。");
  const tick=Math.max(padding/8,step*Math.max(1,Math.round(span/(step*4))));
  exp.bounds={x:base.bounds.x,y:[low-padding,high+padding],step:[base.bounds.step[0],tick]};
  if(key==="integral") {
    exp.bounds.y=[Math.min(0,low)-padding,Math.max(0,high)+padding];
    exp.bounds.step[1]=Math.max(tick,(exp.bounds.y[1]-exp.bounds.y[0])/6);
  }
  exp.viewBounds = values => {
    let highlights;
    if(key==="limit") highlights=[f(1-values.d), f(1+values.d)];
    else if(key==="derivative") highlights=[f(values.a),f(values.a+values.h)];
    else if(key==="taylor") {
      const polynomial=evaluate(0,values.degree).reduceRight((result,c)=>result*values.x+c,0);
      highlights=[f(values.x),polynomial];
    } else return exp.bounds;
    const finite=highlights.filter(Number.isFinite);
    const [bottom,top]=exp.bounds.y;
    const min=Math.min(bottom,...finite), max=Math.max(top,...finite);
    if(min===bottom && max===top) return exp.bounds;
    const margin=(max-min)*.06;
    if(!Number.isFinite(max+margin)||!Number.isFinite(min-margin)) return exp.bounds;
    return {...exp.bounds,y:[min-margin,max+margin],step:[exp.bounds.step[0],(max-min)/5]};
  };
  return exp;
}
function applyExpression(source, chooseBranch = true) {
  let entry;
  if (activeKey === "inverse") {
    const lo = $("domain-start").valueAsNumber, hi = $("domain-end").valueAsNumber;
    const evaluate=compileFunction(source);
    const frequency=evaluate.frequency;
    const bound=Math.PI/(2*Math.abs(frequency));
    const sameDomain=lo===experiment.domain[0] && hi===experiment.domain[1];
    const principal=frequency && ((lo===-bound && hi===bound) ||
      (chooseBranch && sameDomain && source!==edited.get(activeKey)?.source));
    const pole=bound+Math.ceil((lo-bound)/(2*bound))*2*bound;
    if(frequency && !principal && lo<hi && pole<=hi) {
      throw Error("区间包含渐近线 x ≈ "+fmt(pole)+"。可点「正切主值分支」，或选同一连续分支内的端点。");
    }
    const inverse = principal ? principalTangent(frequency) : inverseExperiment(evaluate, lo, hi, source === defaults.inverse);
    entry = {source, experiment: inverse};
  } else if (source !== defaults[activeKey]) {
    entry = {source, experiment:customExperiment(activeKey,compileFunction(source))};
  }
  if(entry) edited.set(activeKey,entry); else edited.delete(activeKey);
  const previous={...values};
  activeKey=null;
  showTopic();
  for(const range of experiment.ranges) {
    if(previous[range.key] === undefined) continue;
    const input=$("range-"+range.key);
    input.value=previous[range.key]; input.dispatchEvent(new Event("input"));
  }
  if(experiment.choices) {
    const choices=experiment.choices;
    const index=choices.options.findIndex(([v])=>v===previous[choices.key]);
    if(index>=0) document.querySelectorAll('.choice-row input')[index].click();
  }
}
