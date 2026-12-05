# SPIDERDRIVE AI — Frontend

## Run locally
1. Keep this folder structure intact.
2. Open the folder with VS Code.
3. Run `index.html` using the Live Server extension.

## AWS API
The frontend currently uses the HTTPS API endpoint already present in `js/app.js`:
`https://ca-81f2327bc2ae4c079ab6ad611ebb8c79.ecs.ap-southeast-2.on.aws`

If this is not the endpoint for the new ECS service, replace the `API_BASE` value at the top of `js/app.js` with the new HTTPS API base URL (without a trailing slash).

The frontend calls:
- `/options`
- `/predict`
- `/statistics`

The API must allow your website origin through CORS. For a GitHub Pages deployment, allow the exact `https://<username>.github.io` origin.

## Statistics behavior
Statistics are loaded live from `/statistics`. Metric counters, the R² gauge, and comparison bars animate when the statistics section enters the viewport. MAE and RMSE are explicitly labeled as values on the API-provided `metric_scale` (normally `log1p(selling_price)`), not currency.
