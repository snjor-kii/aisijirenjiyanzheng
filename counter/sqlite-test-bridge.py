"""Local test adapter only; not a production HTTP server."""
import json
from pathlib import Path
import sqlite3
import sys

connection = sqlite3.connect(sys.argv[1], isolation_level=None)
connection.row_factory = sqlite3.Row
connection.executescript(Path(sys.argv[2]).read_text())
for line in sys.stdin:
    message = json.loads(line)
    try:
        connection.execute('BEGIN IMMEDIATE')
        results = []
        for statement in message['statements']:
            cursor = connection.execute(statement['sql'], statement['values'])
            results.append({'results': [dict(row) for row in cursor.fetchall()], 'success': True})
        connection.execute('COMMIT')
        reply = {'id': message['id'], 'results': results}
    except Exception:
        if connection.in_transaction:
            connection.execute('ROLLBACK')
        reply = {'id': message['id'], 'error': 'database_batch_failed'}
    print(json.dumps(reply), flush=True)
connection.close()
