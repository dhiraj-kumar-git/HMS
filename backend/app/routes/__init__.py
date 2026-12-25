from flask import request


def get_json_dict():
    """Return the parsed JSON body as a dict, or an empty dict if missing/invalid."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}
