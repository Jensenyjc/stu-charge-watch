from platform_client import Provider
import json
print(json.dumps(Provider().stations(), ensure_ascii=False))
