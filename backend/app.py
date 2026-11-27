from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from model_loader import detector
import os

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'frontend'))

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='')
CORS(app)

app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max

@app.route('/')
def serve_index():
    return send_from_directory(FRONTEND_DIR, 'index.html')

@app.route('/api/analyze', methods=['POST'])
def analyze():
    try:
        if 'left_eye' not in request.files or 'right_eye' not in request.files:
            return jsonify({'error': 'Please upload both left and right eye images'}), 400
        
        left_file = request.files['left_eye']
        right_file = request.files['right_eye']
        
        if left_file.filename == '' or right_file.filename == '':
            return jsonify({'error': 'Please select both images'}), 400
        
        # Process uploaded files in memory (compatible with serverless read-only filesystems)
        left_bytes = left_file.read()
        right_bytes = right_file.read()

        # Analyze images
        results = detector.analyze_both_eyes(left_bytes, right_bytes)
        results['left_image'] = left_file.filename
        results['right_image'] = right_file.filename
        
        return jsonify(results), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'healthy', 'models_loaded': len(detector.models)})

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_DEBUG', 'true').lower() == 'true'
    app.run(host='0.0.0.0', debug=debug, port=port)