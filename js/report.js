/* ============================================================
   数学实验平台 · 实验报告生成器
   说明：报告内容由本文件根据计算结果生成；可打印/导出 PDF，
        也可下载为 Word 可编辑的 .doc（HTML）文件。
   ============================================================ */
(function () {
  'use strict';

  const M = window.MathLab;
  const $ = (id) => document.getElementById(id);
  const charts = [];
  const STORE_PREFIX = 'mathlab.report.';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmt(v, digits) {
    return M.formatNumber(v, digits === undefined ? 10 : digits);
  }

  function fmtInt(v) {
    return M.formatInteger(v);
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function dateCN(value) {
    if (!value) return '____年__月__日';
    const parts = value.split('-');
    if (parts.length !== 3) return value;
    return `${parts[0]}年${Number(parts[1])}月${Number(parts[2])}日`;
  }

  function readField(id, fallback) {
    const el = $(id);
    const v = el ? el.value.trim() : '';
    return v || fallback;
  }

  function saveField(id) {
    try {
      const el = $(id);
      if (el) localStorage.setItem(STORE_PREFIX + id, el.value);
    } catch (e) { /* file:// 下个别浏览器可能禁用 localStorage */ }
  }

  function loadField(id) {
    try {
      return localStorage.getItem(STORE_PREFIX + id) || '';
    } catch (e) {
      return '';
    }
  }

  function fieldValue(key) {
    const map = {
      name: readField('reportName', '________'),
      id: readField('reportId', '________'),
      class: readField('reportClass', '________'),
      date: dateCN(readField('reportDate', todayISO()))
    };
    return map[key] || '';
  }

  function table(headers, rows, cls) {
    return `<div class="r-table-wrap"><table class="r-table ${cls || ''}"><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  function mathematica(code) {
    return `<pre class="r-code">${esc(code.trim())}</pre>`;
  }

  function buildReport() {
    const name = esc(fieldValue('name'));
    const sid = esc(fieldValue('id'));
    const cls = esc(fieldValue('class'));
    const date = esc(fieldValue('date'));

    const codeE11 = mathematica(`
a[n_] := Exp[n Log[1 + 1/n]];
Table[{n, N[a[n], 12]}, {n, {1, 2, 5, 10, 100, 1000, 10^6, 10^9}}]
ListPlot[Table[{n, a[n]}, {n, 1, 200}],
  PlotRange -> {1.95, 2.75}, Frame -> True,
  FrameLabel -> {"n", "a_n"}, PlotStyle -> PointSize[0.012]]
Limit[(1 + 1/n)^n, n -> Infinity]`);
    const codeE12 = mathematica(`
Clear[x, y, data];
x = 1/2; y = 1/(x + 1);
data = {{1, x, y}};
For[n = 2, n <= 10, n++,
  x = x^2 + x;
  y = y + 1/(x + 1);
  AppendTo[data, {n, x, y}]];
data
ListPlot[data[[All, {1, 3}]],
  PlotRange -> {0.6, 2.05}, Frame -> True,
  FrameLabel -> {"n", "y_n"}, PlotStyle -> PointSize[0.018]]`);
    const codeE21 = mathematica(`
Manipulate[
 Plot[Sin[c x], {x, -2 Pi, 2 Pi}, PlotRange -> {-1.2, 1.2},
  Frame -> True, FrameLabel -> {"x", "y"},
  PlotLabel -> Row[{"y = sin(", c, " x)"}]],
 {c, -3, 3, 0.1, Appearance -> "Labeled"}]`);
    const codeE22 = mathematica(`
Manipulate[
 Plot[1/(x^2 + 2 x + c), {x, -5, 4}, PlotRange -> {-4, 4},
  Frame -> True, GridLines -> Automatic,
  FrameLabel -> {"x", "f(x)"}, PlotLabel -> Row[{"c = ", c}]],
 {c, {-1, 0, 1, 2, 3}, ControlType -> SetterBar}]`);
    const codeE31 = mathematica(`
Clear[f];
f = Sin[x] + Cos[x];
Plot[f, {x, -1, 4}, PlotRange -> {-1.5, 1.5}, Frame -> True,
  FrameLabel -> {"x", "y"}]
ErFenfa[f_, a0_, b0_, k0_, delta_] := Module[{p, a = a0, b = b0, k},
  Do[p = (a + b)/2;
    If[Abs[f /. x -> p] == 0, Break[]];
    If[(f /. x -> a)*(f /. x -> p) < 0, b = p, a = p];
    Print[N[p, 17], "    n=", k];
    If[Abs[b - a] < delta, Break[]];
    If[k == k0, Print["fail"]], {k, k0}];
  ];
ErFenfa[f, -1, 0, 30, 10^-6]
ErFenfa[f, 0, 4, 30, 10^-6]`);
    const codeE32 = mathematica(`
Clear[f, df, newton];
f[x_] := x^2 + Sqrt[x] - 3;
df[x_] := 2 x + 1/(2 Sqrt[x]);
newton[f_, df_, x0_, delta_] := Module[{x = N[x0], k = 0, m},
  m = Min[df[1], df[2]];
  While[Abs[f[x]] > m delta && k < 20,
    x = x - f[x]/df[x]; k++;
    Print[{k, N[x, 16], N[f[x], 8]}]];
  {x, k, Abs[f[x]]}]
Plot[f[x], {x, 1, 2}, Frame -> True, PlotRange -> {-1, 2.5}]
newton[f, df, 1, 10^-6]`);

    const exp1Rows = [
      ['例 1', 'aₙ = n sin(1/n)', 'a₁₀ = 0.9983341665，a₅₀ = 0.9999333347', '极限为 1'],
      ['例 2', '圆内接正多边形面积', 'n = 20 时边数 3,145,728，S₂₀ = 3.141592653587704（与 π 差 2.09 × 10⁻¹²）', 'Sₙ → π'],
      ['例 3', '算术—几何平均迭代', 'x₅ = y₅ = 1.4567910310469068', '共同极限为 AGM(1, 2)']
    ];
    const exp2Rows = [
      ['例 1', '三类函数图形', 'f(x)、参数曲线、g(x) 可分别或合并观察', '理解函数、参数曲线与连续延拓'],
      ['例 2', 'y = xᵖ 动画', 'p = 1, 1.5, 2, 2.5, 3', 'p 增大，x > 1 时曲线变陡'],
      ['例 3', 'f、f′、f″', '驻点 x = −2, −4/5, 1；拐点 x ≈ −1.53485, −0.06515, 1', '用导数判断极值与凹凸性']
    ];
    const exp3Rows = [
      ['例 1', '图形法', '逐级放大到 [1.2211, 1.2212]', '近似解 1.22112，误差 < 10⁻⁴'],
      ['例 2', '二分法 [0, 2]', '21 次迭代', 'x ≈ 1.221125602722168'],
      ['例 3', 'Newton 法', '初值 x₀ = 2，迭代 5 次', 'x₅ ≈ 1.221124817300546']
    ];

    const limitNs = [1, 2, 5, 10, 100, 1000, 1e6, 1e9];
    const limitHeaders = ['n', ...limitNs.map(n => n === 1e6 ? '10⁶' : (n === 1e9 ? '10⁹' : fmtInt(n)))];
    const limitValues = ['aₙ', ...limitNs.map(n => fmt(M.exp1.limitE(n), 10))];

    const seqRows = M.exp1.ySeries(10);
    const seqTable = table(
      ['n', 'xₙ', 'yₙ', '2 − 1/xₙ₊₁'],
      seqRows.map(r => [r.n, fmt(r.x, 8), fmt(r.y, 14), fmt(r.closed, 14)])
    );

    const paramRows = [
      ['−1', 'x = −1 ± √2；y = 0', 'x = −1，极大值 −1/2', '(−∞,−1−√2)、(−1−√2,−1) 增；(−1,−1+√2)、(0.414,∞) 减', '外侧凹向上，中间凹向下；无拐点'],
      ['0', 'x = −2, 0；y = 0', 'x = −1，极大值 −1', '(−∞,−2)、(−2,−1) 增；(−1,0)、(0,∞) 减', '外侧凹向上，中间凹向下；无拐点'],
      ['1', 'x = −1（二重）；y = 0', '无驻点、无有限极值', '(−∞,−1) 增；(−1,∞) 减', '两分支均凹向上；无拐点'],
      ['2', '无铅直渐近线；y = 0', 'x = −1，极大值 1', '(−∞,−1) 增；(−1,∞) 减', '凹向下 (−1−1/√3, −1+1/√3)，外侧凹向上；拐点 (−1±1/√3, 3/4)'],
      ['3', '无铅直渐近线；y = 0', 'x = −1，极大值 1/2', '(−∞,−1) 增；(−1,∞) 减', '凹向下 (−1−√(2/3), −1+√(2/3))，外侧凹向上；拐点 (−1±√(2/3), 3/8)']
    ];

    const html = `
      <div class="r-cover">
        <div class="r-course">工科数学分析 · 数学实验</div>
        <h1>数学实验报告</h1>
        <div class="r-sub">三个实验的交互求解、习题解答与平台使用说明</div>
        <div class="r-meta">
          <div><span>姓名</span><b data-r="name">${name}</b></div>
          <div><span>学号</span><b data-r="id">${sid}</b></div>
          <div><span>班级</span><b data-r="class">${cls}</b></div>
          <div><span>日期</span><b data-r="date">${date}</b></div>
        </div>
      </div>

      <div class="r-toc">
        <b>报告摘要</b>
        <p>本报告依据《数学实验》中的三个实验完成：数列的极限、一元函数图形及其性态、方程的近似解。报告使用交互式数学实验平台完成全部例题与六道实验习题，给出数值结果、图形解释和算法验证过程，并附上平台使用说明及 Mathematica 求解代码。实验中的计算均由浏览器本地完成，不依赖服务器。</p>
      </div>

      <div class="r-section">
        <div class="r-h2">一、实验目的与实验环境</div>
        <p class="r-p"><b>实验目的：</b>（1）通过点图、割圆术和迭代数列理解数列极限的思想；（2）借助函数图形与一、二阶导数研究函数的单调性、极值、凹凸性和拐点；（3）掌握图形法、二分法和 Newton 迭代法求方程近似解，并比较其特点。</p>
        <p class="r-p"><b>实验环境：</b>Windows 桌面浏览器（Microsoft Edge / Chrome 等），纯 HTML + CSS + JavaScript 实现，无需安装 Mathematica 或连接网络。在线版本：<a href="https://0407zjn.github.io/math-lab/">https://0407zjn.github.io/math-lab/</a>；也可以离线打开网站根目录的 <b>index.html</b>。</p>
        <p class="r-p"><b>实验内容：</b></p>
        ${table(['实验', '主题', '原题页码', '主要方法'], [
          ['实验一', '数列的极限', '1–4', '点图、割圆术、迭代数列、数值误差'],
          ['实验二', '一元函数图形及其性态', '1–5', '函数作图、参数动画、导数与极值/拐点'],
          ['实验三', '方程的近似解', '1–7', '图形法、二分法、Newton 迭代']
        ])}
        <p class="r-p"><b>数据核验：</b>报告与网站中的关键数值均已重新计算复核。对 (1+1/n)ⁿ 使用 exp(n ln(1+1/n)) 避免大 n 时的浮点损失；n = 10⁶、10⁹ 时分别为 2.718280469319377…、2.718281827099904…。方程根、导数值与迭代结果由二分法、Newton 法和独立高精度计算交叉验证。</p>
      </div>

      <div class="r-section">
        <div class="r-h2">二、网站使用说明</div>
        <p class="r-p">网站采用“左侧导航 + 实验标签页 + 交互实验室”的结构。左侧依次是首页、实验一、实验二、实验三和实验报告；每个实验内部再按例题和习题分成标签页。以下说明按实际页面的操作顺序给出。</p>

        <div class="r-h3">2.1 打开与基本导航</div>
        <ul class="r-list">
          <li><b>在线访问：</b><a href="https://0407zjn.github.io/math-lab/">https://0407zjn.github.io/math-lab/</a>（GitHub Pages，手机和电脑均可打开）。</li>
          <li>也可以双击网站文件夹中的 <b>index.html</b>，用浏览器打开。网站可以离线运行，不加载任何外部脚本或字体。</li>
          <li>左侧导航用于切换实验；顶部“生成报告”可快速跳转到报告页；移动端点击左上角菜单按钮展开导航。</li>
          <li>每个实验的标签按钮用于切换“例 1 / 例 2 / 例 3 / 习题”。切换后，相关的 Canvas 图形会重新绘制。</li>
        </ul>

        <div class="r-h3">2.2 实验一：数列的极限</div>
        <ul class="r-list">
          <li><b>例 1（点图观察）</b>：拖动“项数 N”，观察 aₙ = n sin(1/n) 的点列；点击“播放收敛过程”可以自动演示 N 从 1 增到 50。</li>
          <li><b>例 2（割圆术）</b>：拖动“割圆次数 n”，圆内接正多边形边数按 6·2ⁿ⁻¹ 增长；右侧显示面积和与 π 的差绝对值，下面有 20 组完整数据。边数过大时图形按 1440 边形绘制，但面积按真实边数计算。</li>
          <li><b>例 3（迭代数列）</b>：拖动“显示到第 n 项”查看 xₙ、yₙ 的靠拢过程。图中两条曲线与共同极限线重合得很快。</li>
          <li><b>习题 1（重要极限）</b>：拖动 N 或点击 10、100、1,000、10⁶ 等数值快照，观察 (1 + 1/n)ⁿ 与 e 的差。图形最多绘制前 200 项，数值快照会单独显示更大的 n。</li>
          <li><b>习题 2（递推数列）</b>：上方小图显示 yₙ 趋于 2，下方小图以 log₁₀ xₙ 展示 xₙ 的快速增长；右侧给出裂项证明。</li>
        </ul>

        <div class="r-h3">2.3 实验二：一元函数图形及其性态</div>
        <ul class="r-list">
          <li><b>例 1（三类图形）</b>：点击“合并 / f(x) / 参数曲线 / g(x)”，分别观察有理函数、参数曲线和分段函数；合并图沿用原题的纵轴范围 [−1.2, 1.2]。</li>
          <li><b>例 2（幂函数动画）</b>：拖动 p 或点击典型帧（1, 1.5, 2, 2.5, 3），观察 y = xᵖ 在第一象限的变化；纵轴固定 [0, 10]。</li>
          <li><b>例 3（导数与性态）</b>：页面同时给出 f、f′、f″ 三幅图，下方表格列出驻点和拐点。可以对照表格理解“f′ 变号产生极值、f″ 变号产生拐点”。</li>
          <li><b>习题 1（sin(cx)）</b>：拖动 c（−3 到 3）或点击典型值，观察周期由 2π 变为 2π/|c|；c < 0 时图形关于原点反射，c = 0 时退化为 y = 0。</li>
          <li><b>习题 2（参数 c 比较）</b>：用 c = −1, 0, 1, 2, 3 五个按钮切换主图，查看铅直/水平渐近线、驻点与极值；下方五幅小图和统计表给出五个参数的整体比较。</li>
        </ul>

        <div class="r-h3">2.4 实验三：方程的近似解</div>
        <ul class="r-list">
          <li><b>例 1（图形法）</b>：点击“放大一级”或拖动“放大层级”，图形依次限制在 [1, 2]、[1.2, 1.3]、[1.22, 1.23]、[1.221, 1.222]、[1.2211, 1.2212]；切换到“习题 1”可看 sin x + cos x 在 [−1, 4] 内的两个根。</li>
          <li><b>例 2（二分法）</b>：可手工输入 f(x)、端点 a、b 与容差 δ，点击“运行二分法”查看迭代表；点击“扫描区间内全部根”可自动找出全部异号子区间，并可对某个区间继续二分。例题预设在按钮上。</li>
          <li><b>例 3（Newton 法）</b>：输入 f(x)、f′(x)、区间与初值 x₀ 后运行；页面给出迭代序列、残差和根。习题 2 的预设会自动填入 f(x) = x² + √x − 3 与 f′(x) = 2x + 1/(2√x)。</li>
        </ul>

        <div class="r-h3">2.5 表达式输入规则与注意事项</div>
        <ul class="r-list">
          <li>支持 <b>x、+、−、*、/、^</b>，以及括号和 sin、cos、tan、sqrt、abs、exp、ln、log 等函数；常数可写 pi 或 e。例如 <b>4x^3-6x^2+3x-2</b>、<b>x^2+sqrt(x)-3</b>。</li>
          <li>二分法要求 f(a) 与 f(b) 异号；若同号，可先用“扫描区间内全部根”或图形法寻找含根子区间。扫描方法基于取样，遇到切点或重根时可能漏检，需要用导数或图形进一步判断。</li>
          <li>Newton 法要求 f′(x) ≠ 0，且初值要选在收敛范围内。对本题的函数，按 f(x₀)f″(x₀) > 0 选择端点初值。</li>
          <li>页面中的“复制”按钮可复制 Mathematica 代码；数值以双精度浮点数计算，界面一般显示 12–16 位有效数字。</li>
        </ul>

        <div class="r-h3">2.6 生成与导出实验报告</div>
        <ul class="r-list">
          <li>在左侧点击“实验报告”，填写姓名、学号、班级和日期。内容会自动更新到报告封面。</li>
          <li>点击“打印 / 导出 PDF”，在浏览器打印对话框中选择“另存为 PDF”，即可生成排版好的 PDF。</li>
          <li>点击“下载 Word (.doc)”可下载可编辑的 Word 网页格式报告，内含文字、表格和图形。</li>
        </ul>
      </div>

      <div class="r-section">
        <div class="r-h2">三、实验一：数列的极限</div>
        <p class="r-p"><b>实验原理：</b>数列 {aₙ} 的极限为 A，是指当 n 无限增大时，aₙ 无限接近 A。数值实验通过计算有限项、画点图、比较误差来观察这种趋势；数学上还需要用单调有界、夹逼或递推关系证明。</p>
        <div class="r-note"><b>Mathematica 求解说明：</b>以下各题的 Mathematica 代码参照实验例题中的 Table、ListPlot、Plot、Manipulate、Module、Do、While 等命令编写，可直接在 Mathematica 中运行。为便于离线查看，报告中的图像由本平台按相同函数与参数绘制，图形形态与 Mathematica 的输出一致，并非 Mathematica 软件截图。</div>

        <div class="r-h3">3.1 例题结果</div>
        ${table(['例题', '对象', '关键数值', '结论'], exp1Rows)}

        <div class="r-h3">3.2 习题 1：重要极限</div>
        <p class="r-p">按照“取点—描点—观察—验证”的步骤，对 aₙ = (1 + 1/n)ⁿ 依次取 n = 1, 2, 5, 10, 100, 1000, 10⁶, 10⁹，得到：</p>
        ${table(limitHeaders, [limitValues])}
        <p class="r-p"><b>数值说明：</b>为避免大 n 时 (1+1/n)ⁿ 的直接浮点误差，表中 n = 10⁶、10⁹ 的值按 exp(n ln(1+1/n)) 计算。例如 n = 10⁹ 时，aₙ = 2.718281827099904…，确实小于 e。</p>
        <p class="r-p">数列从下方单调递增并趋近于 e。数值上，a₁₀ = 2.5937424601，a₁₀₀ = 2.7048138294，a₁₀₀₀ = 2.7169239322；当 n = 10⁶ 时，aₙ = 2.7182804693。这些值均小于 e = 2.718281828459045…；误差约按 1/(2n) 的速度减小。由单调有界定理或二项式展开可证明极限存在，且等于 e。</p>
        <p class="r-p"><b>Mathematica 求解过程：</b>先用 Table 生成数据，再用 ListPlot 描点，最后用 Limit 直接验证极限。使用 <code>Exp[n Log[1 + 1/n]]</code> 可以避免 (1+1/n)ⁿ 在 n 很大时的精度损失。</p>
        ${codeE11}
        <figure class="r-figure">
          <canvas id="reportFigE11" height="215" aria-label="(1+1/n)^n 的 Mathematica 对应点图"></canvas>
          <figcaption>图 1　Mathematica 代码对应的极限数列点图（本平台绘制）</figcaption>
        </figure>
        <div class="r-answer"><b>习题 1 答案：</b>极限存在，且 <span style="font-family:Cambria Math,serif">lim<sub>n→∞</sub>(1 + 1/n)<sup>n</sup> = e</span>。</div>

        <div class="r-h3">3.3 习题 2：递推数列的极限</div>
        <p class="r-p">取 x₁ = 1/2，xₙ₊₁ = xₙ² + xₙ，yₙ = Σₖ₌₁ⁿ 1/(xₖ + 1)。通过计算前 10 项得到：</p>
        ${table(['n', 'xₙ', 'yₙ', '2 − 1/xₙ₊₁'], seqRows.map(r => [r.n, fmt(r.x, 8), fmt(r.y, 14), fmt(r.closed, 14)]))}
        <p class="r-p"><b>证明：</b>由 xₙ₊₁ = xₙ(xₙ + 1)，有</p>
        <div class="r-formula">1/(xₙ + 1) = xₙ/xₙ₊₁ = 1/xₙ − 1/xₙ₊₁.</div>
        <p class="r-p">因此部分和裂项相消：</p>
        <div class="r-formula">yₙ = 1/x₁ − 1/xₙ₊₁ = 2 − 1/xₙ₊₁.</div>
        <p class="r-p">又因为 x₁ = 1/2，且 xₙ₊₁ = xₙ² + xₙ > xₙ，所以 {xₙ} 单调递增。若它有上界，则由单调有界定理收敛于 L，取极限得 L = L² + L，只能 L = 0，与 xₙ ≥ 1/2 矛盾。因此 xₙ → ∞，从而 yₙ = 2 − 1/xₙ₊₁ → 2。</p>
        <p class="r-p"><b>Mathematica 求解过程：</b>用 For 循环迭代 x、y，并把每一步存入 data，输出前 10 项；再用 ListPlot 观察 yₙ 的趋势（参照例 3 的 For 循环与输出方式）。</p>
        ${codeE12}
        <figure class="r-figure">
          <canvas id="reportFig1" height="230" aria-label="y_n 趋于 2 的图"></canvas>
          <figcaption>图 2　Mathematica 代码对应的部分和数列 yₙ 图像（本平台绘制）</figcaption>
        </figure>
        <div class="r-answer"><b>习题 2 答案：</b>极限存在，且 <span style="font-family:Cambria Math,serif">lim<sub>n→∞</sub> yₙ = 2</span>。数值上 y₁₀ 已在双精度下显示为 2.000000000000000；但 xₙ 的增长极快，证明必须依赖上述裂项与单调性分析。</div>
      </div>

      <div class="r-section">
        <div class="r-h2">四、实验二：一元函数图形及其性态</div>
        <p class="r-p"><b>实验原理：</b>函数图形可以直观显示零点、单调性、极值、凹凸性和渐近线；一阶导数 f′ 的符号决定单调性，二阶导数 f″ 的符号决定凹凸性。图形观察给出猜想，导数计算给出验证。</p>

        <div class="r-h3">4.1 例题结果</div>
        ${table(['例题', '对象', '关键结果', '说明'], exp2Rows)}
        <p class="r-p">例 3 中，f′(x) = 5x⁴ + 4x³ − 15x² − 2x + 8 = (x + 2)(x − 1)²(5x + 4)，所以驻点为 x = −2, −4/5, 1（其中 1 为二重根）。f″(x) = 20x³ + 12x² − 30x − 2 = 2(x − 1)(10x² + 16x + 1)，所以 f″ 的零点为 x = 1 和 x = (−8 ± 3√6)/10。计算得 f(−2) = 0，f(−4/5) = −8.39808，f(−1.5348469) ≈ −3.5240902，f(−0.0651531) ≈ −4.5240698。</p>

        <div class="r-h3">4.2 习题 1：y = sin(cx)</div>
        <p class="r-p">c 改变的是函数的频率而不是振幅。c ≠ 0 时振幅为 1，周期为 2π/|c|；c > 1 时图形横向压缩，0 < c < 1 时横向拉伸，c < 0 时关于原点反射，c = 0 时退化为 y = 0。典型取值如下：</p>
        ${table(['c', '−2', '−1', '0', '1', '2', '3'], [['周期 T', 'π', '2π', '∞（y = 0）', '2π', 'π', '2π/3'], ['振幅', '1', '1', '0', '1', '1', '1']])}
        <p class="r-p"><b>Mathematica 求解过程：</b>用 Manipulate 把参数 c 做成可拖动的控制器，固定横轴 [−2π, 2π] 和纵轴 [−1.2, 1.2] 观察周期的变化（参照例 2 的 Manipulate 写法）。</p>
        ${codeE21}
        <figure class="r-figure">
          <canvas id="reportFigE21" height="215" aria-label="sin(cx) 在 c=0.5 与 c=2 时的图像"></canvas>
          <figcaption>图 3　Mathematica 代码对应的 y = sin(cx) 图像（c = 0.5 与 c = 2，本平台绘制）</figcaption>
        </figure>
        <div class="r-answer"><b>习题 1 答案：</b>振幅不变（c ≠ 0 时为 1），周期 T = 2π/|c|；c < 0 时图形关于原点反射，c = 0 时函数退化为常数 0。</div>

        <div class="r-h3">4.3 习题 2：f(x) = 1/(x² + 2x + c) 的五种情况</div>
        <p class="r-p">通过配方 f(x) = 1/((x + 1)² + c − 1)，可以统一分析渐近线、驻点和凹凸性。f′(x) = −2(x + 1)/(x² + 2x + c)²，因此除 c = 1 时分母在 x = −1 为零外，x = −1 都是驻点；f″(x) = 2(3(x + 1)² − (c − 1))/((x + 1)² + c − 1)³。五种情况汇总如下：</p>
        ${table(['c', '渐近线', '驻点 / 极值', '单调性', '凹凸性与拐点'], paramRows)}
        <p class="r-p"><b>Mathematica 求解过程：</b>用 Manipulate 和 SetterBar 在 c = −1, 0, 1, 2, 3 之间切换；固定纵轴 [−4, 4]，便于比较铅直渐近线与极值（参照例 1 的 Plot 与 Show 写法）。</p>
        ${codeE22}
        <figure class="r-figure">
          <canvas id="reportFig2" height="240" aria-label="c=-1 与 c=2 的两个函数图像"></canvas>
          <figcaption>图 4　Mathematica 代码对应的 c = −1 与 c = 2 图像（本平台绘制）</figcaption>
        </figure>
        <p class="r-p">五种情况都有水平渐近线 y = 0。c < 1 时，分母有两个不同零点，出现两条铅直渐近线；c = 1 时，分母为 (x + 1)²，出现一条铅直渐近线，函数在 x = −1 附近趋于 +∞；c > 1 时分母恒正，没有铅直渐近线，且 x = −1 是极大值点，极大值为 1/(c − 1)。c < 1 时 x = −1 也是极大值点，但极大值为负数；c = 1 时没有有限极值。</p>
        <div class="r-answer"><b>习题 2 答案：</b>c = −1, 0 时各有两条铅直渐近线；c = 1 时有一条铅直渐近线且无有限极值；c = 2, 3 时无铅直渐近线，x = −1 为极大值点，极大值分别为 1 和 1/2。所有情况均有水平渐近线 y = 0。</div>
      </div>

      <div class="r-section">
        <div class="r-h2">五、实验三：方程的近似解</div>
        <p class="r-p"><b>实验原理：</b>若 f 在 [a, b] 上连续且 f(a)f(b) < 0，则 f 在 (a, b) 内至少有一个零点。图形法用于定位，二分法每次把含根区间减半，Newton 法用切线迭代 xₙ₊₁ = xₙ − f(xₙ)/f′(xₙ) 快速逼近。</p>

        <div class="r-h3">5.1 例题结果</div>
        ${table(['例题', '方法', '计算过程', '结果'], exp3Rows)}

        <div class="r-h3">5.2 习题 1：sin x + cos x = 0 在 [−1, 4] 内的解</div>
        <p class="r-p">先用图形法观察。f(x) = sin x + cos x = √2 sin(x + π/4)，因此 f(x) = 0 等价于 x = −π/4 + kπ。在 [−1, 4] 内，k = 0 和 k = 1 对应两个根：x₁ = −π/4 ≈ −0.7853981634，x₂ = 3π/4 ≈ 2.3561944902。</p>
        <p class="r-p">值得注意的是，f(−1) ≈ −0.301 < 0，f(4) ≈ −1.410 < 0，端点同号，不能直接在整个 [−1, 4] 上二分。根据图形可以把区间分割为 [−1, 0] 和 [0, 4]（或更精确地围绕两个根取子区间），再分别二分：</p>
        ${table(['根', '二分区间', '迭代次数', '近似值', '区间长度'], [
          ['x₁', '[−1, 0]', '20', '−0.7853975296020508', '9.54 × 10⁻⁷'],
          ['x₂', '[0, 4]', '22', '2.356194496154785', '9.54 × 10⁻⁷']
        ])}
        <p class="r-p"><b>Mathematica 求解过程：</b>先用 Plot 观察两个零点，再沿用例题的 ErFenfa 模块，分别在 [−1, 0] 和 [0, 4] 上二分（注意 f(−1) 与 f(4) 同号，不能直接在整个区间上二分）。</p>
        ${codeE31}
        <figure class="r-figure">
          <canvas id="reportFig3" height="230" aria-label="sin x + cos x 在 [-1,4] 上的两个零点"></canvas>
          <figcaption>图 5　Mathematica 代码对应的 sin x + cos x 图像（本平台绘制）</figcaption>
        </figure>
        <div class="r-answer"><b>习题 1 答案：</b>区间内有两个解，分别为约 −0.7853981634 和 2.3561944902。图形法先将它们定位到不同子区间，再用二分法分别达到 10⁻⁶ 精度。</div>

        <div class="r-h3">5.3 习题 2：x² + √x − 3 = 0 的 Newton 迭代</div>
        <p class="r-p">在 [1, 2] 上，f(x) = x² + √x − 3 连续，f(1) = −1 < 0，f(2) = 1 + √2 > 0，且 f′(x) = 2x + 1/(2√x) > 0，f″(x) = −1/(4x<sup>3/2</sup>) < 0，所以方程在 [1, 2] 内有唯一实根。由于 f(1)f″(1) > 0，取初值 x₀ = 1。迭代公式为</p>
        <div class="r-formula">xₙ₊₁ = xₙ − (xₙ² + √xₙ − 3) / (2xₙ + 1/(2√xₙ)).</div>
        ${table(['k', 'xₖ', 'f(xₖ)', '|xₖ − xₖ₋₁|'], [
          ['1', '1.400000000000000', '0.143216', '0.400000'],
          ['2', '1.355558563547226', '0.001824', '0.044441'],
          ['3', '1.354977906715653', '3.10 × 10⁻⁷', '0.000581']
        ])}
        <p class="r-p">第 3 次迭代时 |f(x₃)| ≈ 3.10 × 10⁻⁷ < 10⁻⁶，已满足精度要求；再迭代一次得到 x₄ ≈ 1.354977807829426，与精确值 1.3549778078294237 的误差约为 3.5 × 10⁻¹⁵。</p>
        <p class="r-p"><b>Mathematica 求解过程：</b>用函数定义 f、f′，再按例 3 的 Newton 迭代公式编写 While 循环，初值取 x₀ = 1，停止条件取 |f(x)| &lt; mδ。</p>
        ${codeE32}
        <figure class="r-figure">
          <canvas id="reportFigE32" height="215" aria-label="x^2+sqrt(x)-3 的图像与根"></canvas>
          <figcaption>图 6　Mathematica 代码对应的 x² + √x − 3 图像与根（本平台绘制）</figcaption>
        </figure>
        <div class="r-answer"><b>习题 2 答案：</b>取 x₀ = 1，Newton 法迭代 3 次即可达到 10⁻⁶ 精度，得到 x₃ ≈ 1.3549779067；继续迭代得到更精确的 x ≈ 1.3549778078。</div>

        <div class="r-h3">5.4 方法比较</div>
        ${table(['方法', '优点', '局限', '本题表现'], [
          ['图形法', '直观，能快速定位根和隔断区间', '精度受图形尺度限制', '例 1 定位到 1.22112'],
          ['二分法', '只要求连续和端点异号，稳定可靠', '收敛速度较慢，每次只把误差减半', '例 2 迭代 21 次'],
          ['Newton 法', '在根附近二阶收敛，迭代次数少', '需要导数，初值要满足收敛条件', '例 3 迭代 5 次']
        ])}
      </div>

      <div class="r-section">
        <div class="r-h2">六、实验总结</div>
        <p class="r-p">三个实验围绕“数形结合”展开：实验一用点图和迭代数列把“无限接近”变成可见的趋势；实验二用图形提出关于单调性、极值和拐点的猜想，再用一阶、二阶导数加以验证；实验三先通过图形定位根，再用二分法和 Newton 法逐步提高精度。对比可见，二分法稳定但较慢，Newton 法快速但对初值和导数有要求。</p>
        <p class="r-p">在实验过程中也体会到数值实验的边界：图形只能提供近似信息，有限项数值不能代替极限证明；扫描法可能漏掉重根或切点，二分法无法处理端点同号的情形。因此，数值计算、图形观察和理论证明需要相互配合。</p>
        <p class="r-p">本实验平台把三个实验的例题和习题集中在一个离线网页中，参数、图形、数值表和算法迭代可以即时联动，降低了重复计算的成本，也便于观察参数变化对结论的影响。</p>
      </div>

      <div class="r-section r-appendix">
        <div class="r-h2">附录：网站实验内容对应表</div>
        ${table(['实验', '标签页', '交互内容', '对应原题'], [
          ['实验一', '例 1', 'N 滑动、播放、点图与误差', '图 1-1 – 图 1-4'],
          ['', '例 2', '割圆次数、多边形图、20 组面积与误差', '图 1-5 – 图 1-8'],
          ['', '例 3', 'AGM 迭代、双数列图、前 10 项', '图 1-9 – 图 1-10'],
          ['', '习题', '重要极限、递推数列、裂项证明', '习题 1–2'],
          ['实验二', '例 1', '三类图形切换、合并图', '图 2-1 – 图 2-2'],
          ['', '例 2', 'p 滑动、播放与典型帧', '图 2-3 – 图 2-6'],
          ['', '例 3', 'f、f′、f″ 三图与驻点/拐点表', '图 2-7 – 图 2-12'],
          ['', '习题', 'sin(cx) 动画、五个 c 的对比', '习题 1–2'],
          ['实验三', '例 1', '逐级放大、两种题目切换', '图 3-1 – 图 3-6'],
          ['', '例 2', '自定义 f(x)、端点、容差、二分表、扫描', '图 3-7 – 图 3-11'],
          ['', '例 3', '自定义 f、f′、初值、Newton 迭代表', '图 3-12 – 图 3-14'],
          ['', '习题', '双根图形与二分、Newton 答案', '习题 1–2']
        ])}
      </div>

      <div class="r-footer">工科数学分析 · 数学实验报告 · 由交互式数学实验平台生成</div>
    `;
    const content = $('reportContent');
    if (content) content.innerHTML = html;
  }

  function initReportCharts() {
    const rows = M.exp1.ySeries(10);
    const fig1 = $('reportFig1');
    if (fig1) {
      charts.push(new MathPlot(fig1, {
        xMin: 1, xMax: 10, yMin: 0.6, yMax: 2.05,
        xLabel: 'n', yLabel: 'yₙ', left: 48, right: 14, top: 10, bottom: 32,
        xStep: 1, yStep: 0.2, legend: false,
        series: [
          { type: 'hline', y: 2, color: '#e11d48', dash: [5, 5], lineWidth: 1.2 },
          { type: 'line', color: '#2563eb', lineWidth: 2, showPoints: true, radius: 2.6, points: rows.map(r => ({ x: r.n, y: r.y })) }
        ]
      }));
    }
    const fig2 = $('reportFig2');
    if (fig2) {
      charts.push(new MathPlot(fig2, {
        xMin: -5, xMax: 4, yMin: -4, yMax: 4,
        xLabel: 'x', yLabel: 'y', legend: true, xStep: 1, yStep: 1,
        series: [
          { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1 },
          { type: 'vline', x: -1 - Math.sqrt(2), color: '#e11d48', dash: [4, 4], lineWidth: 1.1 },
          { type: 'vline', x: -1 + Math.sqrt(2), color: '#e11d48', dash: [4, 4], lineWidth: 1.1 },
          { name: 'c = −1', type: 'line', color: '#2563eb', lineWidth: 2, fn: x => M.exp2.h(x, -1), breakOnJump: true, samples: 900 },
          { name: 'c = 2', type: 'line', color: '#0d9488', lineWidth: 2, fn: x => M.exp2.h(x, 2), breakOnJump: true, samples: 900 }
        ]
      }));
    }
    const fig3 = $('reportFig3');
    if (fig3) {
      charts.push(new MathPlot(fig3, {
        xMin: -1, xMax: 4, yMin: -1.55, yMax: 1.55,
        xLabel: 'x', yLabel: 'y', left: 48, right: 14, top: 10, bottom: 32,
        xStep: 1, yStep: 0.5, legend: false,
        series: [
          { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1 },
          { type: 'line', color: '#2563eb', lineWidth: 2, fn: M.exp3.trig, breakOnJump: false }
        ],
        markers: [
          { x: -Math.PI / 4, y: 0, color: '#e11d48', label: 'x₁', radius: 4.2 },
          { x: 3 * Math.PI / 4, y: 0, color: '#e11d48', label: 'x₂', radius: 4.2 }
        ]
      }));
    }
    const figE11 = $('reportFigE11');
    if (figE11) {
      const pts = [];
      for (let i = 1; i <= 200; i++) pts.push({ x: i, y: M.exp1.limitE(i) });
      charts.push(new MathPlot(figE11, {
        xMin: 0, xMax: 200, yMin: 1.95, yMax: 2.75,
        xLabel: 'n', yLabel: 'aₙ', left: 48, right: 14, top: 10, bottom: 32,
        legend: false,
        series: [
          { type: 'hline', y: Math.E, color: '#0d9488', dash: [5, 5], lineWidth: 1.2 },
          { type: 'dots', color: '#2563eb', radius: 1.9, points: pts }
        ]
      }));
    }
    const figE21 = $('reportFigE21');
    if (figE21) {
      charts.push(new MathPlot(figE21, {
        xMin: -2 * Math.PI, xMax: 2 * Math.PI, yMin: -1.25, yMax: 1.25,
        xLabel: 'x', yLabel: 'y', legend: true, xStep: Math.PI / 2, yStep: 0.5,
        left: 48, right: 14, top: 10, bottom: 32,
        series: [
          { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1 },
          { name: 'c = 0.5', type: 'line', color: '#2563eb', lineWidth: 2, fn: x => Math.sin(0.5 * x), breakOnJump: false },
          { name: 'c = 2', type: 'line', color: '#d97706', lineWidth: 2, fn: x => Math.sin(2 * x), breakOnJump: false }
        ]
      }));
    }
    const figE32 = $('reportFigE32');
    if (figE32) {
      charts.push(new MathPlot(figE32, {
        xMin: 1, xMax: 2, yMin: undefined, yMax: undefined,
        xLabel: 'x', yLabel: 'f(x)', left: 48, right: 14, top: 10, bottom: 32,
        legend: false,
        series: [
          { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1 },
          { type: 'line', color: '#2563eb', lineWidth: 2, fn: M.exp3.h, breakOnJump: false }
        ],
        markers: [{ x: 1.3549778078294237, y: 0, color: '#e11d48', label: '根', radius: 4.2 }]
      }));
    }
  }

  function setupFields() {
    const ids = ['reportName', 'reportId', 'reportClass', 'reportDate'];
    ids.forEach(id => {
      const el = $(id);
      if (!el) return;
      const saved = loadField(id);
      if (saved) el.value = saved;
    });
    const dateEl = $('reportDate');
    if (dateEl && !dateEl.value) dateEl.value = todayISO();
    ids.forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        saveField(id);
        const dataKey = id.replace('report', '').toLowerCase();
        const key = dataKey === 'name' ? 'name' : dataKey === 'id' ? 'id' : dataKey === 'class' ? 'class' : 'date';
        $$('[data-r="' + key + '"]').forEach(node => {
          node.textContent = fieldValue(key);
        });
      });
    });
  }

  function $$(selector, root) {
    return Array.from((root || document).querySelectorAll(selector));
  }

  function downloadWord() {
    const content = $('reportContent');
    if (!content) return;
    const clone = content.cloneNode(true);
    const originalCanvases = $$('canvas', content);
    const cloneCanvases = $$('canvas', clone);
    originalCanvases.forEach((canvas, i) => {
      const img = document.createElement('img');
      try {
        img.src = canvas.toDataURL('image/png');
      } catch (e) {
        img.src = '';
      }
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      const target = cloneCanvases[i];
      if (target && target.parentNode) target.parentNode.replaceChild(img, target);
    });

    const css = `
      @page { size: A4; margin: 2cm; }
      body { font-family: "宋体", SimSun, serif; font-size: 10.5pt; line-height: 1.75; color: #222; margin: 0; }
      .r-cover { text-align: center; border-bottom: 2px solid #1e3a5f; padding-bottom: 16pt; margin-bottom: 18pt; }
      .r-course { font-size: 11pt; color: #666; letter-spacing: 2pt; }
      .r-cover h1 { font-family: "黑体", SimHei, sans-serif; font-size: 24pt; margin: 12pt 0 5pt; color: #102a49; }
      .r-sub { font-size: 11pt; color: #555; }
      .r-meta { margin: 16pt auto 0; width: 70%; font-size: 10.5pt; }
      .r-meta div { border-bottom: 1px solid #bbb; padding: 3pt 0; margin: 3pt 0; }
      .r-meta span { display: inline-block; width: 50pt; color: #666; }
      .r-toc { border: 1px solid #ccd9e8; background: #f7faff; padding: 8pt 12pt; margin: 12pt 0; }
      .r-toc b { display: block; margin-bottom: 4pt; color: #1e3a5f; }
      .r-h2 { font-family: "黑体", SimHei, sans-serif; font-size: 14pt; color: #16375d; border-bottom: 1px solid #ccd9e8; padding-bottom: 4pt; margin: 18pt 0 8pt; }
      .r-h3 { font-family: "黑体", SimHei, sans-serif; font-size: 11.5pt; color: #25466d; margin: 12pt 0 5pt; }
      .r-p { margin: 5pt 0; text-indent: 2em; }
      .r-list { margin: 5pt 0; padding-left: 18pt; }
      .r-formula { border-left: 3px solid #9ab9e8; background: #f7faff; padding: 6pt 9pt; margin: 7pt 0; font-family: "Cambria Math", "Times New Roman", serif; }
      .r-table-wrap { overflow: visible; }
      .r-table { width: 100%; border-collapse: collapse; margin: 7pt 0 10pt; font-size: 9.5pt; page-break-inside: avoid; }
      .r-table th { background: #eef5fd; border: 1px solid #ccd9e8; padding: 4pt; text-align: left; color: #31557f; }
      .r-table td { border: 1px solid #d8e4f0; padding: 4pt; vertical-align: top; }
      .r-answer { border: 1px solid #cde8dd; background: #f2fbf6; padding: 7pt 9pt; margin: 7pt 0; }
      .r-figure { text-align: center; margin: 10pt 0; page-break-inside: avoid; }
      .r-figure img { max-width: 100%; border: 1px solid #d8e4f0; }
      .r-figure figcaption { font-size: 9pt; color: #666; margin-top: 3pt; }
      .r-footer { border-top: 1px solid #ccd9e8; padding-top: 8pt; margin-top: 18pt; text-align: center; color: #888; font-size: 8.5pt; }
    `;
    const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>数学实验报告</title><style>${css}</style></head><body>${clone.innerHTML}</body></html>`;
    const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
    const a = document.createElement('a');
    const name = readField('reportName', '');
    a.download = '数学实验报告' + (name ? '_' + name : '') + '.doc';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    setupFields();
    buildReport();
    initReportCharts();
    const printBtn = $('printReport');
    if (printBtn) printBtn.addEventListener('click', () => window.print());
    const downloadBtn = $('downloadDoc');
    if (downloadBtn) downloadBtn.addEventListener('click', downloadWord);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
