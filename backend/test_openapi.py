import json

with open('/tmp/openapi_spec.json', 'rb') as f:
    d = json.load(f)

paths = d.get('paths', {})
for p in sorted(paths.keys()):
    methods = list(paths[p].keys())
    print(f'{p} [{", ".join(methods)}]')
