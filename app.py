import os
import psycopg2
from psycopg2.extras import RealDictCursor
from flask import Flask, request, jsonify, render_template_string

app = Flask(__name__)

def get_conn():
    db_url = os.environ.get('DATABASE_URL')
    if db_url:
        return psycopg2.connect(db_url, cursor_factory=RealDictCursor)
    return psycopg2.connect(
        host=os.environ.get('DB_HOST', os.environ.get('POSTGRES_HOST', 'localhost')),
        port=os.environ.get('DB_PORT', os.environ.get('POSTGRES_PORT', '5432')),
        dbname=os.environ.get('DB_NAME', os.environ.get('POSTGRES_DB', 'preview_db')),
        user=os.environ.get('DB_USER', os.environ.get('POSTGRES_USER', 'postgres')),
        password=os.environ.get('DB_PASSWORD', os.environ.get('POSTGRES_PASSWORD', 'postgres')),
        cursor_factory=RealDictCursor
    )

def init_db():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                CREATE TABLE IF NOT EXISTS incidents (
                    id SERIAL PRIMARY KEY,
                    title VARCHAR(255) NOT NULL,
                    service VARCHAR(100) NOT NULL,
                    severity VARCHAR(32) NOT NULL DEFAULT 'medium',
                    status VARCHAR(32) NOT NULL DEFAULT 'open',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
        conn.commit()

HTML = """
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Incident Tracker — Python + PostgreSQL</title>
  <style>
    body { font-family: sans-serif; background: #f8fafc; color: #0f172a; padding: 24px; margin: 0; }
    .wrap { max-width: 980px; margin: 0 auto; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin-bottom: 18px; }
    input, select { padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; margin-right: 8px; }
    button { background: #2563eb; color: #fff; border: none; padding: 9px 16px; border-radius: 6px; cursor: pointer; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th { background: #f1f5f9; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1 style="margin:0 0 4px;">Incident Response Tracker</h1>
    <p style="margin:0 0 18px;color:#64748b;font-size:13px;">Python Flask + PostgreSQL Provisioned Sandbox</p>
    <div class="card">
      <form id="incForm">
        <input name="title" placeholder="Incident Title" required />
        <input name="service" placeholder="Service Name" required />
        <select name="severity"><option>low</option><option selected>medium</option><option>high</option><option>critical</option></select>
        <button type="submit">Log Incident</button>
      </form>
    </div>
    <div class="card">
      <table>
        <thead><tr><th>ID</th><th>Title</th><th>Service</th><th>Severity</th><th>Status</th><th>Action</th></tr></thead>
        <tbody id="rows"></tbody>
      </table>
    </div>
  </div>
  <script>
    async function load() {
      const res = await fetch('/api/incidents');
      const data = await res.json();
      document.getElementById('rows').innerHTML = data.map(r => `
        <tr>
          <td>#${r.id}</td><td>${r.title}</td><td>${r.service}</td><td>${r.severity}</td><td>${r.status}</td>
          <td><button onclick="del(${r.id})" style="background:#dc2626;padding:4px 10px;">Delete</button></td>
        </tr>`).join('');
    }
    document.getElementById('incForm').onsubmit = async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      await fetch('/api/incidents', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
      e.target.reset(); load();
    };
    async function del(id) { await fetch('/api/incidents/' + id, { method: 'DELETE' }); load(); }
    load();
  </script>
</body>
</html>
"""

@app.route('/')
def index():
    init_db()
    return render_template_string(HTML)

@app.route('/health')
def health():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT 1')
    return jsonify({'status': 'ok', 'db': 'postgres'})

@app.route('/api/incidents', methods=['GET', 'POST'])
def incidents():
    init_db()
    with get_conn() as conn:
        with conn.cursor() as cur:
            if request.method == 'POST':
                d = request.get_json(force=True)
                cur.execute(
                    "INSERT INTO incidents (title, service, severity, status) VALUES (%s, %s, %s, %s) RETURNING *",
                    (d.get('title'), d.get('service'), d.get('severity', 'medium'), d.get('status', 'open'))
                )
                row = cur.fetchone()
                conn.commit()
                return jsonify(row), 201
            cur.execute("SELECT * FROM incidents ORDER BY id DESC")
            return jsonify(cur.fetchall())

@app.route('/api/incidents/<int:inc_id>', methods=['DELETE'])
def delete_incident(inc_id):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM incidents WHERE id = %s", (inc_id,))
        conn.commit()
    return jsonify({'deleted': True})

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3000))
    app.run(host='0.0.0.0', port=port)
