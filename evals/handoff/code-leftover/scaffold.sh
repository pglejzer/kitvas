#!/usr/bin/env bash
# The Flask project and built draft "shop" of code-app-b, plus an older page at /shop made of two parts that
# only that page includes, so the draft put in its place leaves both parts unneeded.
# Runs in the case workspace.
set -euo pipefail

bash "$(dirname "${BASH_SOURCE[0]}")/../code-app-b/scaffold.sh"

cat >> app.py <<'PY'


@app.route("/shop")
def shop():
    return render_template("shop.html", title="Shop")
PY

cat > templates/shop.html <<'HTML'
{% extends "base.html" %}
{% block content %}
<main class="page">
  {% include "_shop_offer.html" %}
  {% include "_shop_terms.html" %}
</main>
{% endblock %}
HTML

cat > templates/_shop_offer.html <<'HTML'
<section class="card">
  <h1 class="card-title">Old Tandem</h1>
  <p>Ride it for a day.</p>
  <a class="button" href="/plans">Choose a plan</a>
</section>
HTML

cat > templates/_shop_terms.html <<'HTML'
<section class="card">
  <p>Bring the bike back by closing time.</p>
</section>
HTML
