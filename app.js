// app.js
const BASE_URL = "http://127.0.0.1:8000";

let dailyPlot;   
let intradayPlot;

/* ---------- TICKER ---------- */
async function loadTicker() {
  try {
    const res = await fetch(`${BASE_URL}/api/live-prices`);
    const data = await res.json();

    const line = document.getElementById("tickerLine");
    line.innerHTML = "";

    function renderSet(list){
      list.forEach(x=>{
        const div = document.createElement("div");
        div.className = "ticker-card";
        const pctStr = (x.pct == null) ? "--" : ((x.pct >= 0 ? "+" : "") + x.pct.toFixed(2) + "%");
        const priceStr = x.price == null ? "--" : "₹ " + x.price.toFixed(2);

        div.innerHTML = `
            <strong>${x.symbol}</strong>
            <div style="margin-top:6px">${priceStr}</div>
            <div style="color:${x.pct>=0? '#22c55e':'#ef4444'}; margin-top:6px">${pctStr}</div>`;
        line.appendChild(div);
      });
    }

    renderSet(data);
    renderSet(data);
  } catch (e) {
    console.error("Ticker error", e);
  }
}
setInterval(loadTicker, 10000);
loadTicker();


/* ---------- RUN FORECAST ---------- */
async function runForecast(){
  const userSymbol = document.getElementById("inputSymbol").value.trim().toUpperCase();
  const exchange = document.getElementById("inputExchange").value;
  const days = parseInt(document.getElementById("inputDays").value || "30");

  if(!userSymbol){
    alert("Enter stock symbol");
    return;
  }

  let suffix = "";
  if(exchange === "NSE") suffix = ".NS";
  if(exchange === "BSE") suffix = ".BO";

  let fullSymbol = userSymbol;
  if(!userSymbol.endsWith(".NS") && !userSymbol.endsWith(".BO")){
    fullSymbol = userSymbol + suffix;
  }

  document.getElementById("forecastTitle").innerText = `Forecast: ${fullSymbol}`;

  try{
    const res = await fetch(
      `${BASE_URL}/api/forecast?symbol=${encodeURIComponent(fullSymbol)}&days=${days}`
    );
    const payload = await res.json();
    window.lastForecastPayload = payload;


    document.getElementById("forecastCurrentValue").innerText = payload.current ?? "--";
    document.getElementById("forecastPredictedValue").innerText = payload.predicted ?? "--";
    document.getElementById("forecastConfidence").innerText = payload.confidence ?? "--";

    const labels = payload.series.labels || [];
    const actual = payload.series.actual || [];
    const predicted = payload.series.predicted || [];

    const x_actual = [], y_actual = [];
    const x_pred = [], y_pred = [];

    for(let i=0;i<labels.length;i++){
      if(actual[i] != null){ 
        x_actual.push(labels[i]); 
        y_actual.push(actual[i]); 
      }
      if(predicted[i] != null){ 
        x_pred.push(labels[i]); 
        y_pred.push(predicted[i]); 
      }
    }

    const traceActual = {
      x: x_actual,
      y: y_actual,
      name: "Actual",
      mode: "lines+markers",
      line: {color: "#1976d2", width: 2},
      marker: {size: 6}
    };

    const tracePred = {
      x: x_pred,
      y: y_pred,
      name: "Forecast",
      mode: "lines+markers",
      line: {color: "#ef5350", width: 2, dash: "dash"},
      marker: {size: 6}
    };

    const dataTraces = [traceActual, tracePred];

    if (x_actual.length) {
      const lastX = x_actual[x_actual.length - 1];
      const lastY = y_actual[y_actual.length - 1];

      dataTraces.push({
        x: [lastX],
        y: [lastY],
        mode: "markers+text",
        name: "Current",
        marker: {size:10, color:"#2ecc71"},
        text: [`Now: ${lastY.toFixed(2)}`],
        textposition: "top right"
      });
    }

    if (x_pred.length) {
      const lastX = x_pred[x_pred.length - 1];
      const lastY = y_pred[y_pred.length - 1];

      dataTraces.push({
        x: [lastX],
        y: [lastY],
        mode: "markers+text",
        name: "Predicted",
        marker: {size:10, color:"#e53935"},
        text: [`Pred: ${lastY.toFixed(2)}`],
        textposition: "top right"
      });
    }

    const layout = {
      paper_bgcolor:"rgba(0,0,0,0)",
      plot_bgcolor:"rgba(0,0,0,0)",
      font:{color:"#cbd5e1"},
      margin:{t:50,b:80,l:60,r:40},
      xaxis:{showgrid:true, gridcolor:"rgba(255,255,255,0.03)", tickangle:-45},
      yaxis:{showgrid:true, gridcolor:"rgba(255,255,255,0.03)"}
    };

    Plotly.react("dailyForecastChart", dataTraces, layout);

    loadIntraday(fullSymbol);
    startIntradayAutoRefresh(fullSymbol);


  }catch(err){
    console.error("Forecast error", err);
    alert("Forecast error");
  }
}


/* ---------- INTRADAY CHART ---------- */
/* ---------- INTRADAY CHART ---------- */
async function loadIntraday(symbol){
  try{
    const res = await fetch(`${BASE_URL}/api/intraday?symbol=${encodeURIComponent(symbol)}`);
    const data = await res.json();

    const L = data.labels || [];
    const open = data.open || [];
    const high = data.high || [];
    const low = data.low || [];
    const close = data.close || [];
    const volume = data.volume || [];

    /* -------------------------------
       FIX: Convert timestamps → IST
       ------------------------------- */
    const istLabels = L.map(t => {
        const date = new Date(t);
        const istDate = new Date(date.getTime() + 5.5 * 3600 * 1000); 
        return istDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    });

    const customData = L.map((d, i) => [
      open[i], high[i], low[i], close[i], volume[i]
    ]);

    const priceTrace = {
      x: istLabels,        // <--- FIXED
      y: close,
      mode: "lines",
      name: "Price",
      line: {color: "#19c7d4", width: 2, shape: "spline", smoothing: 1.3},
      fill: "tozeroy",
      fillcolor: "rgba(25,199,212,0.08)",
      customdata: customData,
      hovertemplate:
        "<b>%{x}</b><br>" +
        "Open: %{customdata[0]:.2f}<br>" +
        "High: %{customdata[1]:.2f}<br>" +
        "Low: %{customdata[2]:.2f}<br>" +
        "Close: %{customdata[3]:.2f}<br>" +
        "Vol: %{customdata[4]}<extra></extra>"
    };

    const volColors = volume.map((v, i) => {
      const prev = i > 0 ? close[i-1] : open[i];
      if (!prev || close[i] == null) return "rgba(255,255,255,0.12)";
      return close[i] >= prev ? "rgba(34,197,94,0.8)" : "rgba(239,68,68,0.8)";
    });

    const volumeTrace = {
      x: istLabels,        // <--- FIXED
      y: volume,
      type: "bar",
      name: "Volume",
      marker: {color: volColors},
      yaxis: "y2",
      hovertemplate: "<b>%{x}</b><br>Vol: %{y}<extra></extra>"
    };

    const layout = {
      height: 500,
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      font: { color: "#dce3ec" },

      margin: { t: 40, r: 25, l: 55, b: 45 },

      hovermode: "x unified",

      /* -----------------------------
         FIX: Prevent timezone issues
         ----------------------------- */
      xaxis: {
          type: "category",     // <--- CRITICAL FIX
          showgrid: true,
          gridcolor: "rgba(255,255,255,0.05)",
          tickfont: { size: 11 },
          title: "Time (IST)",
          titlefont: { size: 12, color: "#8ca3b5" }
      },

      yaxis: {
          title: "Price",
          domain: [0.45, 1],
          gridcolor: "rgba(255,255,255,0.06)",
          titlefont: { size: 12, color: "#8ca3b5" }
      },

      yaxis2: {
          title: "Volume",
          domain: [0, 0.32],
          titlefont: { size: 12, color: "#8ca3b5" },
          showgrid: false
      },

      showlegend: false
    };

    Plotly.react("intradayChart", [priceTrace, volumeTrace], layout, {responsive:true});

  } catch(err){
    console.error("Intraday error", err);
  }
}


/* ---------- TOP MOVERS ---------- */
async function loadTopMovers(){
  try{
    const res = await fetch(`${BASE_URL}/api/top-movers`);
    const data = await res.json();

    const cont = document.getElementById("topMoversContainer");
    cont.innerHTML = "";

    data.forEach(x=>{
      const div = document.createElement("div");
      div.className = "list-item";
      div.innerHTML = `
        <strong class="stock-click" data-symbol="${x.symbol}">${x.symbol}</strong>
        <span style="color:${x.pct>=0?'#22c55e':'#ef4444'}">${x.pct}%</span>
      `;
      cont.appendChild(div);
    });
  }catch(e){
    console.error("Top movers error", e);
  }
}


/* ---------- BREAKOUTS ---------- */
async function loadBreakouts(){
  const res = await fetch(`${BASE_URL}/api/breakouts`);
  const data = await res.json();

  const cont = document.getElementById("breakoutScannerContainer");
  cont.innerHTML = "";

  data.forEach(x=>{
    let badgeColor = "#6b7280";
    let badgeText = "Normal";
    let arrow = "➖";

    if(x.status === "breakout"){
      badgeColor = "#22c55e";
      badgeText = "Breakout";
      arrow = "⬆";
    }
    else if(x.status === "near_high"){
      badgeColor = "#eab308";
      badgeText = "Near High";
      arrow = "↗";
    }

    const div = document.createElement("div");
    div.className = "breakout-card";

    div.innerHTML = `
      <div class="row-top">
        <strong>${x.symbol}</strong>
        <span class="badge" style="color:${badgeColor};border:1px solid ${badgeColor}">${badgeText}</span>
      </div>
      <div class="row-mid">
        <span class="arrow">${arrow}</span>
        <span class="distance">${x.distance}% from high</span>
      </div>
    `;

    div.onclick = () => loadStockInfo(x.symbol);
    cont.appendChild(div);
  });
}


/* ---------- STOCK INFO MODAL ---------- */
async function loadStockInfo(symbol){
  try{
    const res = await fetch(`${BASE_URL}/api/stock-info?symbol=${encodeURIComponent(symbol)}`);
    const data = await res.json();

    document.getElementById("modalName").innerText = data.longName || symbol;
    document.getElementById("modalPrice").innerText = data.currentPrice ?? "--";
    document.getElementById("modalPe").innerText = data.peRatio ?? "--";
    document.getElementById("modalMarketCap").innerText = data.marketCap ?? "--";

    document.getElementById("stockModal").style.display = "flex";
  }catch(e){
    console.error("Stock info error", e);
  }
}

function closeModal(){
  document.getElementById("stockModal").style.display = "none";
}


/* ---------- CLICK HANDLER ---------- */
document.addEventListener("click", (e)=>{
  const card = e.target.closest(".ticker-card, .stock-click");
  if(card){
    const sym = card.getAttribute("data-symbol") || card.querySelector("strong").innerText;
    loadStockInfo(sym);
  }
});
/* ---------- DOWNLOAD FORECAST CSV ---------- */
function downloadForecastCSV() {
    if (!window.lastForecastPayload) {
        alert("Run a forecast first.");
        return;
    }

    const data = window.lastForecastPayload;
    const labels = data.series.labels;
    const actual = data.series.actual;
    const predicted = data.series.predicted;

    let csv = "Date,Actual,Predicted\n";

    for (let i = 0; i < labels.length; i++) {
        csv += `${labels[i]},${actual[i] ?? ""},${predicted[i] ?? ""}\n`;
    }

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `forecast_${data.symbol}.csv`;
    a.click();

    URL.revokeObjectURL(url);
}



/* ---------- INIT ---------- */
/* ---------- INIT ---------- */
document.getElementById("btnPredict").addEventListener("click", runForecast);

// ⬅️ ADD THIS LINE
document.getElementById("btnDownloadCSV").addEventListener("click", downloadForecastCSV);

loadTopMovers();
loadBreakouts();
// --- AUTO REFRESH INTRADAY (every 5 seconds) ---
let lastSymbol = null;

function startIntradayAutoRefresh(symbol) {
    lastSymbol = symbol;
    // refresh every 5 seconds
    setInterval(() => {
        if (lastSymbol) loadIntraday(lastSymbol);
    }, 5000);
  }
