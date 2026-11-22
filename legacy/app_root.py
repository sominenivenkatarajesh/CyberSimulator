from flask import Flask, jsonify, send_from_directory

app = Flask(__name__, static_folder=".", static_url_path="")

@app.route("/")
def index():
    return send_from_directory(".", "index.html")

@app.route("/register")
def register():
    return send_from_directory(".", "register.html")

@app.route("/forgot")
def forgot():
    return send_from_directory(".", "forgot.html")

@app.route("/dashboard")
def dashboard():
    return send_from_directory(".", "dashboard.html")

@app.route("/api/health")
def health():
    return jsonify({
        "status": "success",
        "message": "Flask is successfully installed and working!"
    })

if __name__ == "__main__":
    app.run(debug=True, port=5000)

