import sqlite3
conn = sqlite3.connect('C:/SWP/streamhud/backend/data/streamhud.db')
tables = conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
with open('C:/SWP/streamhud/backend/db_check_output.txt', 'w') as f:
    for t in tables:
        name = t[0]
        cols = conn.execute(f'PRAGMA table_info({name})').fetchall()
        col_names = [c[1] for c in cols]
        f.write(f"=== {name} ===\n")
        f.write(f"{col_names}\n\n")
conn.close()
