import json
with open('/tmp/players_response.json') as f:
    data = json.load(f)
with open('C:/SWP/streamhud/backend/players_output.txt', 'w') as f:
    for p in data[:2]:  # Show first 2 players
        f.write(json.dumps(p, indent=2) + '\n\n')
    f.write(f'Total players: {len(data)}\n')
