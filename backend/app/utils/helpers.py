from flask import jsonify

def success_response(data=None, message=None, status_code=200):
    payload = {'success': True}
    if message:
        payload['message'] = message
    if data:
        if isinstance(data, dict):
            payload.update(data)
        else:
            payload['data'] = data
    return jsonify(payload), status_code

def error_response(error, message=None, status_code=400):
    payload = {'success': False, 'error': error}
    if message:
        payload['message'] = message
    return jsonify(payload), status_code
