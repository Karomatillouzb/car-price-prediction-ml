UPDATED FILES — copy into your project using these paths:

- index.html (existing page layout; no change needed)
- css/style.css
- js/app.js
- app.py
- model/model.py

Important:
1. Keep assets/car1.png and assets/spider.png.
2. The car image is enlarged by CSS.
3. The prediction is converted from INR to approximate USD using ₹83.5 per $1. This is a fixed example rate; update INR_PER_USD in js/app.js and 83.5 in app.py if you want a different rate.
4. Run model/model.py again to create model/model.pkl and model/metrics.json.
5. Deploy the updated app.py and model/metrics.json to ECS. The /statistics endpoint reads real metrics created by model/model.py.
6. Then push frontend changes to GitHub main so GitHub Pages redeploys.
7. Statistics MAE/RMSE are evaluated on original INR prices, then converted to USD for display. R² is unchanged.
