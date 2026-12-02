# Updated Used Car Price Estimator files

Replace the matching files in your repository with these files:
- index.html
- css/style.css
- js/app.js
- app.py
- model/model.py (the updated model.py should replace your existing model/model.py)

Important:
1. Keep your existing assets/spider.png and assets/car1.png files.
2. Run model.py from the project structure where dataset/ and model/ are sibling folders. This creates model/model.pkl and model/metrics.json.
3. Rebuild and push the Docker image, then redeploy/restart the ECS service because app.py and model metrics endpoint changed.
4. The frontend calls the existing AWS API URL configured in js/app.js.
5. Metrics MAE/RMSE are on the log1p(selling_price) scale, not INR.
