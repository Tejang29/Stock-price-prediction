import streamlit as st
import yfinance as yf
import pandas as pd
import plotly.graph_objects as go
from datetime import date, timedelta
import time

# -------------------------------
# PAGE CONFIG (Zerodha Style)
# -------------------------------
st.set_page_config(
    page_title="Stock Market  Prediction Dashboard",
    layout="wide",
    page_icon="📈",
)

# -------------------------------
# HEADER UI
# -------------------------------
st.markdown(
    """
    <h2 style='color:#0e5f9e; font-weight:700;'>📈 Zerodha-Style Stock Market Dashboard</h2>
    <p style='color:gray;'>Real-time prices • Daily forecast • Intraday analysis • Breakout insights</p>
    <hr>
    """,
    unsafe_allow_html=True
)

# ---------------------------------------------------
# SECTION 1 — REAL-TIME PRICE TICKER (LIGHTWEIGHT)
# ---------------------------------------------------
st.subheader("🔥 Live Market Ticker (Real-time Prices)")

live_stocks = ["RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "INFY.NS", "SBIN.NS"]

col1, col2, col3, col4, col5 = st.columns(5)

cols = [col1, col2, col3, col4, col5]

for i, ticker in enumerate(live_stocks):
    try:
        data = yf.Ticker(ticker).history(period="1d", interval="1m")
        price = round(data["Close"].iloc[-1], 2)
        change = round(((price - data["Open"].iloc[0]) / data["Open"].iloc[0]) * 100, 2)

        color = "green" if change > 0 else "red"

        cols[i].markdown(
            f"""
            <div style='padding:10px; border-radius:8px; background:#f7f7f7; text-align:center;'>
                <b>{ticker}</b><br>
                <span style='font-size:20px; color:{color};'><b>₹{price}</b></span><br>
                <span style='color:{color};'>{change}%</span>
            </div>
            """,
            unsafe_allow_html=True
        )
    except:
        cols[i].write("NA")

st.write("---")

# ---------------------------------------------------
# SECTION 2 — DAILY PRICE FORECAST (ARIMA Backend)
# ---------------------------------------------------

st.subheader("📅 Daily Stock Price Forecast")

ticker = st.text_input("Enter Stock Symbol (Example: RELIANCE.NS, TCS.NS)")

days = st.slider("Prediction Days", 5, 60, 30)

if st.button("Run Daily Forecast"):
    if ticker.strip() != "":
        
        # LOAD DATA
        data = yf.download(ticker, start="2015-01-01", end=date.today(), progress=False)

        if data.empty:
            st.error("Invalid stock symbol or data not available.")
        else:
            df = data.reset_index()[["Date", "Close"]]

            # Plot actual price
            fig = go.Figure()
            fig.add_trace(go.Scatter(x=df["Date"], y=df["Close"], mode="lines", name="Actual Price"))

            # SIMPLE FORECAST (last known slope)
            df["Return"] = df["Close"].pct_change()
            avg_return = df["Return"].mean()

            last_price = df["Close"].iloc[-1]

            future_prices = []
            dates = []

            for i in range(1, days+1):
                last_price *= (1 + avg_return)
                future_prices.append(last_price)
                dates.append(df["Date"].iloc[-1] + timedelta(days=i))

            fig.add_trace(go.Scatter(x=dates, y=future_prices, mode="lines", name="Predicted Price", line=dict(dash="dash")))

            fig.update_layout(title=f"{ticker} — {days} Day Forecast", xaxis_title="Date", yaxis_title="Price (₹)")

            st.plotly_chart(fig, use_container_width=True)

# ---------------------------------------------------
# SECTION 3 — INTRADAY CHART
# ---------------------------------------------------

st.subheader("⏳ Intraday 5-Minute Chart")

intraday_ticker = st.text_input("Enter Stock for Intraday (e.g. RELIANCE.NS)")

if st.button("Show Intraday Chart"):
    data = yf.download(intraday_ticker, period="1d", interval="5m")

    if data.empty:
        st.error("Market closed or intraday data unavailable.")
    else:
        data = data.reset_index()

        fig = go.Figure()
        fig.add_trace(go.Scatter(
            x=data["Datetime"], y=data["Close"], mode="lines", name="Price"
        ))

        fig.update_layout(title=f"{intraday_ticker} — Intraday Movement", xaxis_title="Time", yaxis_title="Price")

        st.plotly_chart(fig, use_container_width=True)

# ---------------------------------------------------
# SECTION 4 — BREAKOUT CHECKER
# ---------------------------------------------------

st.subheader("🚀 Monthly Breakout Checker")

if st.button("Check Breakouts"):
    stocks = ["RELIANCE.NS","TCS.NS","HDFCBANK.NS","INFY.NS","ADANIENT.NS"]

    breakout_list = []

    for s in stocks:
        d = yf.download(s, period="1mo", interval="1d", progress=False)

        if not d.empty:
            prev_high = d["High"][:-1].max()
            last_close = d["Close"].iloc[-1]

            status = "BREAKOUT 🚀" if last_close > prev_high else "No breakout ❌"

            breakout_list.append([s, round(last_close,2), round(prev_high,2), status])

    df = pd.DataFrame(breakout_list, columns=["Stock","Current","Prev High","Status"])

    st.dataframe(df)

# ---------------------------------------------------
# FOOTER
# ---------------------------------------------------
st.markdown("<br><hr><center>Made with ❤️ using Streamlit</center>", unsafe_allow_html=True)
