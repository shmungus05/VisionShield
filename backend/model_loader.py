import io
import os
import numpy as np
import onnxruntime as ort
from PIL import Image


class DiseaseDetector:
    def __init__(self, model_dir=None):
        self.models = {}
        self.model_dir = model_dir or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models')
        self.load_models()

    def load_models(self):
        """Load all three disease detection ONNX models."""
        model_names = ['dr', 'amd', 'glaucoma']
        sess_options = ort.SessionOptions()
        sess_options.intra_op_num_threads = 1

        for disease in model_names:
            model_path = os.path.join(self.model_dir, f'odir_{disease}_model.onnx')
            session = ort.InferenceSession(
                model_path,
                sess_options=sess_options,
                providers=['CPUExecutionProvider'],
            )
            self.models[disease] = session

        print("✅ All ONNX models loaded on CPU")

    def preprocess_image(self, image_source):
        """Preprocess image path or file-like stream for model inference."""
        if isinstance(image_source, (bytes, bytearray)):
            image_source = io.BytesIO(image_source)

        with Image.open(image_source) as img:
            rgb = img.convert('RGB').resize((384, 384), Image.BILINEAR)
            arr = np.asarray(rgb, dtype=np.float32) / 255.0

        # NCHW layout: (1, 3, 384, 384)
        return np.transpose(arr, (2, 0, 1))[np.newaxis, ...]

    def predict(self, image_source, disease_type):
        """Predict disease probability for an image."""
        session = self.models[disease_type]
        input_tensor = self.preprocess_image(image_source)
        input_name = session.get_inputs()[0].name
        logits = session.run(None, {input_name: input_tensor})[0]
        logit_val = float(np.asarray(logits).reshape(-1)[0])
        probability = float(1.0 / (1.0 + np.exp(-np.clip(logit_val, -60.0, 60.0))))
        return probability

    def analyze_both_eyes(self, left_source, right_source):
        """Analyze both eyes and return comprehensive results."""
        diseases = ['dr', 'amd', 'glaucoma']
        thresholds = {
            'dr': 0.50,
            'amd': 0.50,
            'glaucoma': 0.50,
        }

        results = {
            'left_eye': {},
            'right_eye': {},
            'recommendations': [],
            'precautions': [],
        }

        for disease in diseases:
            left_prob = self.predict(left_source, disease)
            right_prob = self.predict(right_source, disease)
            max_prob = max(left_prob, right_prob)

            results['left_eye'][disease] = {
                'probability': left_prob,
                'detected': left_prob >= thresholds[disease],
            }

            results['right_eye'][disease] = {
                'probability': right_prob,
                'detected': right_prob >= thresholds[disease],
            }

            if max_prob >= thresholds[disease]:
                results['recommendations'].append({
                    'disease': disease.upper(),
                    'probability': max_prob,
                    'severity': 'High' if max_prob > 0.75 else 'Moderate' if max_prob > 0.50 else 'Low',
                })

        if results['recommendations']:
            results['precautions'] = self.generate_precautions(results['recommendations'])
            results['diagnosis'] = 'REFER - Disease Detected'
        else:
            results['diagnosis'] = 'NORMAL - No Disease Detected'
            results['precautions'] = self.generate_preventive_care()

        return results

    def generate_precautions(self, recommendations):
        """Generate medical precautions based on detected diseases."""
        precautions = {
            'dr': [
                "Schedule immediate appointment with ophthalmologist",
                "Monitor blood sugar levels regularly",
                "Control blood pressure and cholesterol",
                "Avoid smoking and limit alcohol consumption",
                "Schedule regular eye examinations every 3-6 months",
                "Maintain healthy diet rich in leafy greens",
                "Exercise regularly for 30 minutes daily",
                "Monitor and control blood sugar levels",
                "Wear sunglasses when outdoors",
                "Avoid rubbing your eyes",
            ],
            'amd': [
                "Schedule immediate comprehensive eye examination",
                "Use Amsler grid daily to monitor vision changes",
                "Take AREDS2 vitamin supplements as prescribed",
                "Wear UV-protective sunglasses outdoors",
                "Quit smoking immediately if you smoke",
                "Eat foods rich in lutein and zeaxanthin",
                "Monitor blood pressure regularly",
                "Wear sunglasses with UV protection",
                "Avoid smoking and maintain healthy weight",
                "Schedule regular eye examinations every 3-6 months",
            ],
            'glaucoma': [
                "Schedule immediate appointment with ophthalmologist",
                "Use prescribed eye drops regularly as directed",
                "Schedule regular eye pressure checks every 3-6 months",
                "Avoid activities that increase eye pressure",
                "Wear protective eyewear during sports",
                "Exercise regularly but avoid head-down positions",
                "Limit caffeine intake",
                "Sleep with head elevated",
                "Avoid tight collars and tight neckties",
                "Schedule regular visual field tests",
            ],
        }

        all_precautions = []
        for rec in recommendations:
            disease = rec['disease'].lower()
            if disease in precautions:
                all_precautions.extend(precautions[disease])

        return list(set(all_precautions))[:5]

    def generate_preventive_care(self):
        """Generate preventive care recommendations for normal results."""
        return [
            "Schedule annual comprehensive eye examinations",
            "Maintain healthy blood sugar and blood pressure levels",
            "Eat a balanced diet rich in vitamins A, C, and E",
            "Wear UV-protective sunglasses when outdoors",
            "Take regular breaks during screen time (20-20-20 rule)",
            "Maintain healthy weight and exercise regularly",
            "Avoid smoking and limit alcohol consumption",
            "Wear protective eyewear during sports activities",
            "Get regular eye examinations every 1-2 years",
            "Maintain proper lighting when reading",
        ]


detector = DiseaseDetector()
