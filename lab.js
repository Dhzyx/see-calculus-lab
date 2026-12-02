"use strict";

const colors = {
  purple: "#603ac3",
  teal: "#137a67",
  amber: "#a85313",
  ink: "#342b48",
  plot: "#fcfbff"
};

const $ = (id) => document.getElementById(id);
const canvas = $("plot");
const context = canvas.getContext("2d");
const xSquared = (x) => x * x;
const line = (x) => 1 + x;
const number = (value, digits = 3) => value.toFixed(digits).replace("-", "−");
const fraction = (top, bottom) => '<span class="frac"><span>' + top + '</span><span>' + bottom + '</span></span>';
const swatch = (label, color, style = "") => ({ label, color, style });

function taylorTerm(x, power) {
  let term = x;
  for (let p = 3; p <= power; p += 2) {
    term *= -(x * x) / (p * (p - 1));
  }
  return term;
}

function taylorValue(x, degree) {
  let sum = 0;
  for (let power = 1; power <= degree; power += 2) {
    sum += taylorTerm(x, power);
  }
  return sum;
}

function taylorError(x, degree) {
  const firstOmitted = degree + 2;
  let term = taylorTerm(x, firstOmitted);
  let remainder = term;
  for (let power = firstOmitted + 2; power <= 39; power += 2) {
    term *= -(x * x) / (power * (power - 1));
    remainder += term;
  }
  return Math.abs(remainder);
}

function integralEstimate(n, endpoint) {
  let sum = 0;
  const offset = endpoint === "right" ? 1 : 0;
  for (let i = 0; i < n; i++) {
    sum += xSquared((i + offset) / n);
  }
  return sum / n;
}

const taylorParts = [
  "<i>x</i>",
  "− " + fraction("<i>x</i><sup>3</sup>", "3!"),
  "+ " + fraction("<i>x</i><sup>5</sup>", "5!"),
  "− " + fraction("<i>x</i><sup>7</sup>", "7!")
];

const experiments = {
  inverse: inverseExperiment(compileFunction(defaults.inverse), 0, 2, true),
  limit: {
    title: "一个没有函数值的极限",
    question: "从左右两侧靠近 x = 1 时，两个取样点的高度会趋近同一个值吗？",
    observation: "把距离缩小到 0.01。两点的高度一边升到 1.99，另一边降到 2.01，都趋近 2。空心圆表示 x = 1 处无定义，极限依然存在。",
    ranges: [
      { key: "d", label: "到 x = 1 的距离 δ", min: .01, max: 1.5, step: .01, initial: .75, digits: 2 }
    ],
    legend: [swatch("函数", colors.purple), swatch("取样点", colors.teal, "dot"), swatch("空心点", colors.purple, "ring")],
    bounds: { x: [-1, 3], y: [-.45, 4.4], step: [1, 1] },
    formula: () => '<i>f</i>(<i>x</i>) = ' + fraction("<i>x</i><sup>2</sup> − 1", "<i>x</i> − 1") + ' <span>(<i>x</i> ≠ 1)</span>',
    readings({ d }) {
      return [["左侧取样 (x, y)", "(" + number(1 - d, 2) + ", " + number(2 - d, 2) + ")"],
        ["右侧取样 (x, y)", "(" + number(1 + d, 2) + ", " + number(2 + d, 2) + ")"],
        ["f(1)", "无定义"], ["x → 1 时的极限", "2"]];
    },
    caption: "沿紫色直线靠近空心点 (1, 2)。",
    draw(plot, { d }) {
      plot.curve(line, colors.purple);
      for (const x of [1 - d, 1 + d]) {
        plot.segment(x, 0, x, line(x), colors.teal, [3, 4], 1);
        plot.dot(x, line(x), colors.teal, 5);
      }
      plot.dot(1, 2, colors.purple, 6, true);
    }
  },
  derivative: {
    title: "当割线变成切线",
    question: "选定切点 a，让 h 从正值或负值趋近 0。两条线的斜率怎样变化？",
    observation: "固定 a，比较左右两侧。割线斜率与切线斜率之差恰好为 h。两点重合时，切线斜率就是 f′(a)。",
    ranges: [
      { key: "a", label: "切点横坐标 a", min: -1.5, max: 1.5, step: .05, initial: .65, digits: 2 },
      { key: "h", label: "横向位移 h", min: -1.2, max: 1.2, step: .01, initial: .85, digits: 2 }
    ],
    legend: [swatch("抛物线", colors.purple), swatch("切线", colors.teal), swatch("割线", colors.amber, "dash")],
    bounds: { x: [-3, 3], y: [-1.3, 8.4], step: [1, 2] },
    formula: ({ h }) => h === 0
      ? '<i>f</i>′(<i>a</i>) = 2<i>a</i>'
      : fraction("<i>f</i>(<i>a</i> + <i>h</i>) − <i>f</i>(<i>a</i>)", "<i>h</i>") + ' = 2<i>a</i> + <i>h</i>',
    readings({ a, h }) {
      return [["函数", "f(x) = x²"], ["第二点横坐标 a + h", number(a + h, 2)],
        ["割线斜率", h === 0 ? "两点重合" : number(2 * a + h, 2)], ["切线斜率 f′(a)", number(2 * a, 2)]];
    },
    caption: "切线经过切点。两点分开时，虚线割线经过两个取样点。",
    draw(plot, { a, h }) {
      const anchor = xSquared(a);
      plot.curve(xSquared, colors.purple);
      plot.curve((x) => anchor + 2 * a * (x - a), colors.teal);
      if (h !== 0) {
        plot.curve((x) => anchor + (2 * a + h) * (x - a), colors.amber, [6, 5]);
        plot.dot(a + h, xSquared(a + h), colors.amber, 5);
      }
      plot.dot(a, anchor, colors.teal, 5);
    }
  },
  integral: {
    title: "用矩形逼近曲线下面积",
    question: "先用相同数量的矩形比较两种取样方式，再增加矩形数量。误差怎样变化？",
    observation: "x² 在 [0, 1] 上递增，左端点矩形低估面积，右端点矩形高估面积。分割越细，两种估计越接近 1/3。",
    ranges: [
      { key: "n", label: "矩形数量 n", min: 1, max: 60, step: 1, initial: 6, digits: 0 }
    ],
    choices: { key: "endpoint", label: "取样方式", options: [["left", "左端点"], ["right", "右端点"]], initial: "right" },
    legend: [swatch("y = x²", colors.purple), swatch("近似矩形", colors.teal, "area")],
    bounds: { x: [-.12, 1.2], y: [-.1, 1.25], step: [.25, .25] },
    formula: ({ endpoint }) => endpoint === "left"
      ? '<i>L</i><sub>n</sub> = ' + fraction("1", "<i>n</i>") + ' ∑<sub><i>i</i>=0</sub><sup><i>n</i>−1</sup> (<i>i</i>/<i>n</i>)²'
      : '<i>R</i><sub>n</sub> = ' + fraction("1", "<i>n</i>") + ' ∑<sub><i>i</i>=1</sub><sup><i>n</i></sup> (<i>i</i>/<i>n</i>)²',
    readings({ n, endpoint }) {
      const estimate = integralEstimate(n, endpoint);
      return [["单个矩形宽度 Δx", number(1 / n, 4)], ["矩形面积之和", number(estimate, 6)],
        ["定积分 ∫₀¹ x² dx", "1/3"], ["估计值 − 真值", number(estimate - 1 / 3, 6)]];
    },
    caption: "矩形宽度相同，高度取自每段的左端点或右端点。",
    draw(plot, { n, endpoint }) {
      const offset = endpoint === "right" ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const sample = (i + offset) / n;
        const height = xSquared(sample);
        plot.rectangle(i / n, (i + 1) / n, height);
        if (n <= 15) plot.dot(sample, height, colors.teal, 3);
      }
      plot.curve(xSquared, colors.purple, [], [0, 1]);
    }
  },
  taylor: {
    title: "用多项式描出正弦曲线",
    question: "固定取样点，依次提高阶数。再把点移向原点，两条曲线的高度差会怎么变？",
    observation: "先在 x = 2 比较各阶误差，再试 x = 4。每个多项式都在 x = 0 与 sin x 相交，展开点处的误差为 0。",
    ranges: [
      { key: "x", label: "取样位置 x（弧度）", min: -4.6, max: 4.6, step: .02, initial: 2, digits: 2 }
    ],
    choices: { key: "degree", label: "多项式阶数", options: [[1, "1 阶"], [3, "3 阶"], [5, "5 阶"], [7, "7 阶"]], initial: 3 },
    legend: [swatch("sin x", colors.purple), swatch("泰勒多项式", colors.teal, "dash")],
    bounds: { x: [-5, 5], y: [-3.3, 3.3], step: [1, 1] },
    formula: ({ degree }) => '<span><i>P</i><sub>' + degree + '</sub>(<i>x</i>) =</span> ' +
      taylorParts.slice(0, (degree + 1) / 2).map((part) => '<span class="term">' + part + "</span>").join(" "),
    readings({ x, degree }) {
      const error = taylorError(x, degree);
      const errorLabel = error > 0 && error < .000001 ? error.toExponential(3) : number(error, 6);
      return [["正弦值 sin x", number(Math.sin(x), 6)], ["多项式值 P(x)", number(taylorValue(x, degree), 6)], ["绝对误差", errorLabel]];
    },
    caption: "同一横坐标处，两个点的高度差就是绝对误差。",
    draw(plot, { x, degree }) {
      const actual = Math.sin(x);
      const approximation = taylorValue(x, degree);
      plot.curve(Math.sin, colors.purple);
      plot.curve((value) => taylorValue(value, degree), colors.teal, [6, 5]);
      plot.segment(x, actual, x, approximation, colors.amber, [3, 4], 2);
      plot.dot(x, approximation, colors.teal, 6, true);
      plot.dot(x, actual, colors.purple, 4);
    }
  }
};

function createPlot(width, height, bounds) {
  const area = { left: 45, right: width - 23, top: 18, bottom: height - 31 };
  context.font = "12px system-ui, sans-serif";
  const tickText = y => String(Number(y.toPrecision(15))).replace("-", "−");
  const startTick = Math.ceil(bounds.y[0]/bounds.step[1]);
  for(let i=0;i<24;i++) {
    const value=(startTick+i)*bounds.step[1];
    if(value>bounds.y[1]) break;
    area.left=Math.max(area.left,Math.min(width*.4,context.measureText(tickText(value)).width+10));
  }
  if (bounds.equalScale) {
    const w = area.right - area.left, h = area.bottom - area.top;
    const size = Math.min(w,h);
    area.left += (w-size)/2;
    area.top += (h-size)/2;
    area.right = area.left + size;
    area.bottom = area.top + size;
  }
  const [xMin, xMax] = bounds.x;
  const [yMin, yMax] = bounds.y;
  const px = (x) => area.left + (x - xMin) / (xMax - xMin) * (area.right - area.left);
  const py = (y) => area.bottom - (y - yMin) / (yMax - yMin) * (area.bottom - area.top);

  function segment(x1, y1, x2, y2, color, dash = [], weight = 1) {
    context.beginPath();
    context.lineWidth = weight;
    context.strokeStyle = color;
    context.setLineDash(dash);
    context.moveTo(px(x1), py(y1));
    context.lineTo(px(x2), py(y2));
    context.stroke();
  }

  function axes() {
    context.font = "12px system-ui, sans-serif";
    context.fillStyle = "#5a526e";
    context.textAlign = "center";
    context.textBaseline = "middle";
    const [stepX, stepY] = bounds.step;
    for (let x = Math.ceil(xMin / stepX) * stepX; x <= xMax; x += stepX) {
      segment(x, yMin, x, yMax, "#e9e4f4");
      context.fillText(String(x).replace("-", "−"), px(x), area.bottom + 14);
    }
    context.textAlign = "right";
    const firstTick=Math.ceil(yMin/stepY);
    for (let i=0;i<24;i++) {
      const y=(firstTick+i)*stepY;
      if(y>yMax) break;
      segment(xMin, y, xMax, y, "#e9e4f4");
      context.fillText(tickText(y), area.left - 7, py(y));
    }
    if(yMin<=0 && yMax>=0) segment(xMin, 0, xMax, 0, "#817793", [], 1.2);
    segment(0, yMin, 0, yMax, "#817793", [], 1.2);
    context.fillStyle = colors.ink;
    context.font = "italic 14px Georgia, serif";
    context.textAlign = "left";
    context.fillText("x", area.right + 7, Math.min(area.bottom,Math.max(area.top,py(0))));
    context.fillText("y", px(0) + 6, area.top - 8);
  }

  function curve(fn, color, dash = [], domain = bounds.x, reflect = false) {
    const [min, max] = domain;
    const samples = Math.max(100, Math.ceil(width / 2));
    context.beginPath();
    context.strokeStyle = color;
    context.lineWidth = 2.7;
    context.setLineDash(dash);
    const scale=reflect?(area.right-area.left)/(xMax-xMin):(area.bottom-area.top)/(yMax-yMin);
    function vertex(x,y,connect) {
      const u=px(reflect?y:x), v=py(reflect?x:y);
      if(Number.isFinite(u) && Number.isFinite(v)) context[connect?"lineTo":"moveTo"](u,v);
    }
    function trace(a,fa,b,fb,depth) {
      const m=(a+b)/2, fm=fn(m);
      const finite=Number.isFinite(fa)&&Number.isFinite(fb)&&Number.isFinite(fm);
      const deviation=Math.abs(fm-(fa/2+fb/2))*scale;
      if(finite && deviation<=.65) { vertex(b,fb,true); return; }
      if(depth<7 && (Number.isFinite(fa)||Number.isFinite(fb)||Number.isFinite(fm))) {
        const floor=reflect?xMin:yMin, ceiling=reflect?xMax:yMax;
        if(finite && (Math.min(fa,fb,fm)>ceiling || Math.max(fa,fb,fm)<floor)) { vertex(b,fb,false); return; }
        trace(a,fa,m,fm,depth+1);
        trace(m,fm,b,fb,depth+1);
      } else vertex(b,fb,false);
    }
    let a=min, fa=fn(a);
    vertex(a,fa,false);
    for(let i=1;i<=samples;i++) {
      const b=min+i/samples*(max-min), fb=fn(b);
      trace(a,fa,b,fb,0);
      a=b; fa=fb;
    }
    context.stroke();
  }

  function dot(x, y, color, radius, hollow = false) {
    context.beginPath();
    context.arc(px(x), py(y), radius, 0, Math.PI * 2);
    context.fillStyle = hollow ? colors.plot : color;
    context.fill();
    context.setLineDash([]);
    context.strokeStyle = hollow ? color : colors.plot;
    context.lineWidth = hollow ? 2.5 : 1.3;
    context.stroke();
  }

  function rectangle(left, right, height) {
    const w = px(right) - px(left);
    const h = py(0) - py(height);
    context.fillStyle = "#137a6730";
    context.strokeStyle = colors.teal;
    context.lineWidth = 1;
    context.setLineDash([]);
    context.fillRect(px(left), py(height), w, h);
    context.strokeRect(px(left), py(height), w, h);
  }

  axes();
  context.save();
  context.beginPath();
  context.rect(area.left - 1, area.top - 1, area.right - area.left + 2, area.bottom - area.top + 2);
  context.clip();
  function label(x,y,text,first) {
    context.font="13px system-ui, sans-serif";
    context.textAlign="left";
    context.textBaseline="middle";
    const labelWidth=context.measureText(text).width;
    const left=Math.max(area.left+3, Math.min(area.right-labelWidth-3,px(x)+(first?-labelWidth-8:8)));
    const top=Math.max(area.top+10, Math.min(area.bottom-10,py(y)+(first?14:-14)));
    context.fillStyle=colors.plot;
    context.fillRect(left-2,top-8,labelWidth+4,16);
    context.fillStyle=colors.ink;
    context.fillText(text,left,top);
  }
  return { curve, segment, dot, rectangle, label };
}

const links = Array.from(document.querySelectorAll(".topics a"));
let activeKey;
let editTimer;
let experiment;
let values;

function draw() {
  if (!experiment || !context) return;
  const { width, height } = canvas.getBoundingClientRect();
  if (width < 70 || height < 60) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const plot = createPlot(width, height, experiment.viewBounds?.(values) || experiment.bounds);
  experiment.draw(plot, values);
  context.restore();
}

function update() {
  $("formula").innerHTML = "<span>" + experiment.formula(values) + "</span>";
  const readings = experiment.readings(values);
  // The data contains only fixed labels and locally calculated numbers.
  $("readings").innerHTML = readings.map(([label, value]) => "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>").join("");
  canvas.setAttribute("aria-label", experiment.title + "。图形的数值见实验参数下方。");
  draw();
}

function rangeMarkup({ key, label, min, max, step, initial, digits }) {
  const id = "range-" + key;
  return '<div><div class="range-head"><label for="' + id + '">' + label + '</label>' +
    '<output id="value-' + key + '" for="' + id + '">' + number(initial, digits) + '</output></div>' +
    '<input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + initial + '">' +
    '<div class="range-ends" aria-hidden="true"><span>' + number(min, digits) + "</span><span>" + number(max, digits) + "</span></div></div>";
}

function choiceMarkup({ label, options, initial }) {
  return '<fieldset class="choices"><legend>' + label + '</legend><div class="choice-row">' +
    options.map(([value, name], index) => '<label><input class="sr-only" type="radio" name="choice" value="' + index + '"' +
      (value === initial ? " checked" : "") + '><span>' + name + "</span></label>").join("") +
    "</div></fieldset>";
}

function setControls() {
  const { ranges, choices } = experiment;
  const controls = $("controls");
  controls.innerHTML = ranges.map(rangeMarkup).join("") + (choices ? choiceMarkup(choices) : "");
  values = Object.fromEntries(ranges.map(({ key, initial }) => [key, initial]));
  for (const { key, digits } of ranges) {
    $("range-" + key).addEventListener("input", (event) => {
      values[key] = event.target.valueAsNumber;
      $("value-" + key).value = number(values[key], digits);
      update();
    });
  }
  if (choices) {
    values[choices.key] = choices.initial;
    controls.querySelector(".choices").addEventListener("change", (event) => {
      values[choices.key] = choices.options[Number(event.target.value)][0];
      update();
    });
  }
  update();
}

function showTopic() {
  const hash = location.hash.slice(1);
  const key = Object.hasOwn(experiments, hash) ? hash : "limit";
  if (activeKey === key) return;
  clearTimeout(editTimer);
  activeKey = key;
  experiment = edited.get(key)?.experiment || experiments[key];
  $("domain").hidden = key !== "inverse";
  $("try-tangent").hidden = key !== "inverse" || !!experiment.openDomain;
  $("domain").querySelector("legend").textContent = experiment.openDomain ? "原函数定义区间（开区间，两端不取）" : "原函数定义区间";
  $("try-counterexample").hidden = key !== "inverse" || !!experiment.branches;
  $("branch-actions").hidden = !experiment.branches?.length;
  experiment.branches?.forEach(([lo,hi],index)=>{
    const button=$(index?"branch-right":"branch-left");
    button.textContent=(index?"右半支":"左半支")+" ["+fmt(lo)+", "+fmt(hi)+"]";
    button.onclick=()=>applyDomain(edited.get("inverse")?.source || defaults.inverse,lo,hi);
  });
  if (key === "inverse") {
    $("domain-start").value = experiment.domain[0];
    $("domain-end").value = experiment.domain[1];
  }
  const source=edited.get(key)?.source || defaults[key];
  $("expression").value = source;
  $("plotted-function").textContent = source.includes("=") ? source : "f(x) = " + source;
  $("feedback").textContent = "";
  for (const link of links) {
    if (link.hash === "#" + key) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  $("experiment-title").textContent = experiment.title;
  $("question").textContent = experiment.question;
  $("observation").textContent = experiment.observation;
  $("caption").textContent = experiment.caption;
  $("legend").innerHTML = experiment.legend.map(({ label, color, style }) =>
    '<span><i aria-hidden="true" class="' + style + '" style="--swatch:' + color + '"></i>' + label + '</span>').join("");
  setControls();
}

window.addEventListener("hashchange", () => {
  const url = new URL(location.href);
  url.searchParams.delete("fn");
  url.searchParams.delete("from");
  url.searchParams.delete("to");
  clearSharedControls(url);
  history.replaceState(null,"",url);
  showTopic();
});
$("reset").addEventListener("click", () => {
  edited.delete(activeKey);
  activeKey = null;
  showTopic();
});
function applyDomain(source,lo,hi) {
  $("expression").value=source;
  $("domain-start").value=lo;
  $("domain-end").value=hi;
  $("editor").requestSubmit();
}
$("try-counterexample").addEventListener("click",()=>applyDomain("x^2",-2,2));
$("try-tangent").addEventListener("click",()=>{
  let source=$("expression").value.trim(), frequency;
  try { frequency=compileFunction(source).frequency; } catch { /* Use the example for incomplete expressions. */ }
  if(!frequency) { source="tan(x)"; frequency=1; }
  const bound=Math.PI/(2*Math.abs(frequency));
  applyDomain(source,-bound,bound);
});
function applyDraft() {
  clearTimeout(editTimer);
  try {
    applyExpression($("expression").value.trim());
    $("feedback").textContent = "已更新图形与读数";
  } catch(error) {
    $("feedback").textContent = error.message + " 图中保留上次成功绘制的函数。";
    if(activeKey==="inverse") $("try-tangent").hidden=false;
  }
}
$("editor").addEventListener("submit", event => {
  event.preventDefault();
  applyDraft();
});
$("editor").addEventListener("input", () => {
  clearTimeout(editTimer);
  $("feedback").textContent = "正在编辑…";
  editTimer=setTimeout(applyDraft,400);
});
new ResizeObserver(draw).observe(canvas.parentElement);

let shareTimer;
function clearSharedControls(url) {
  for(const key of [...url.searchParams.keys()]) {
    if(key.startsWith("p.")) url.searchParams.delete(key);
  }
}
function restoreSharedControls(query) {
  for(const range of experiment.ranges) {
    const raw=query.get("p."+range.key);
    if(!raw?.trim()) continue;
    const value=Number(raw);
    if(!Number.isFinite(value)||value<range.min||value>range.max) continue;
    const input=$("range-"+range.key);
    input.value=String(value);
    values[range.key]=input.valueAsNumber;
    $("value-"+range.key).value=number(values[range.key],range.digits);
  }
  const choice=experiment.choices;
  if(choice) {
    const index=choice.options.findIndex(([v])=>String(v)===query.get("p."+choice.key));
    if(index>=0) {
      document.querySelectorAll(".choice-row input")[index].checked=true;
      values[choice.key]=choice.options[index][0];
    }
  }
  update();
}
$("share").addEventListener("click", async () => {
  const url = new URL(location.href);
  url.hash = activeKey;
  clearSharedControls(url);
  for(const [key,value] of Object.entries(values)) url.searchParams.set("p."+key,value);
  url.searchParams.delete("fn");
  if(edited.has(activeKey)) url.searchParams.set("fn",edited.get(activeKey).source);
  url.searchParams.delete("from");
  url.searchParams.delete("to");
  if(activeKey === "inverse" && edited.has(activeKey)) {
    url.searchParams.set("from",experiment.domain[0]);
    url.searchParams.set("to",experiment.domain[1]);
  }
  try {
    await navigator.clipboard.writeText(url.href);
    $("share").textContent = "已复制链接";
    $("share-status").textContent = "已复制当前实验链接";
    clearTimeout(shareTimer);
    shareTimer = setTimeout(() => {
      $("share").textContent = "复制实验链接";
      $("share-status").textContent = "";
    }, 2200);
  } catch {
    window.prompt("复制当前实验链接", url.href);
  }
});

showTopic();
const sharedExpression = new URL(location.href).searchParams.get("fn");
if(sharedExpression) {
  if(activeKey === "inverse") {
    const query = new URL(location.href).searchParams;
    $("domain-start").value = query.get("from") ?? 0;
    $("domain-end").value = query.get("to") ?? 2;
  }
  try { applyExpression(sharedExpression,!new URL(location.href).searchParams.has("from")); }
  catch(error) {
    $("expression").value=sharedExpression;
    $("feedback").textContent=error.message+" 图中保留默认示例。";
  }
}
restoreSharedControls(new URL(location.href).searchParams);

const wave = $("wave").getContext("2d");
if (wave) {
  for (let row = -10; row <= 10; row++) {
    wave.beginPath();
    for (let x = 0; x <= 880; x += 3) {
      const t = x / 880;
      const y = 170 + 75*Math.sin(t*7 + row*.13) + row*(8 + 9*t);
      if (!x) wave.moveTo(x,y); else wave.lineTo(x,y);
    }
    wave.strokeStyle = row === 0 ? "#d9f8a7" : "#629986";
    wave.lineWidth = row === 0 ? 4 : 1.5;
    wave.stroke();
  }
}
$("load-state").hidden=!!context;
