from flask import Flask, render_template, request, jsonify
from flask_sqlalchemy import SQLAlchemy
import os

app = Flask(__name__)
# Ensure the instance folder exists
os.makedirs(os.path.join(app.instance_path, ''), exist_ok=True)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///gradeflow.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

class Subject(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    target_grade = db.Column(db.Float, nullable=False)
    assessments = db.relationship('Assessment', backref='subject', lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        completed_weight = 0
        points_achieved = 0
        
        assessments_data = []
        for a in self.assessments:
            assessments_data.append(a.to_dict())
            if a.score is not None:
                completed_weight += a.weight
                points_achieved += a.score * (a.weight / 100.0)

        remaining_weight = 100.0 - completed_weight
        
        if completed_weight > 0:
            current_grade = points_achieved / (completed_weight / 100.0)
        else:
            current_grade = None

        required_points = self.target_grade - points_achieved
        if remaining_weight > 0:
            required_average = required_points / (remaining_weight / 100.0)
        else:
            required_average = None

        return {
            'id': self.id,
            'name': self.name,
            'target_grade': self.target_grade,
            'assessments': assessments_data,
            'current_grade': round(current_grade, 2) if current_grade is not None else None,
            'completed_weight': round(completed_weight, 2),
            'remaining_weight': round(remaining_weight, 2),
            'required_average': round(required_average, 2) if required_average is not None else None
        }

class Assessment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subject.id'), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    weight = db.Column(db.Float, nullable=False)
    score = db.Column(db.Float, nullable=True)

    def to_dict(self):
        return {
            'id': self.id,
            'subject_id': self.subject_id,
            'name': self.name,
            'weight': self.weight,
            'score': self.score
        }

with app.app_context():
    db.create_all()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/subjects', methods=['GET', 'POST'])
def manage_subjects():
    if request.method == 'GET':
        subjects = Subject.query.all()
        return jsonify([s.to_dict() for s in subjects])
    elif request.method == 'POST':
        data = request.json
        new_subject = Subject(name=data['name'], target_grade=float(data['target_grade']))
        db.session.add(new_subject)
        db.session.commit()
        return jsonify(new_subject.to_dict()), 201

@app.route('/api/subjects/<int:id>', methods=['DELETE'])
def delete_subject(id):
    subject = Subject.query.get_or_404(id)
    db.session.delete(subject)
    db.session.commit()
    return '', 204

@app.route('/api/assessments', methods=['POST'])
def add_assessment():
    data = request.json
    score = data.get('score')
    score = float(score) if score is not None and str(score).strip() != '' else None
    
    new_assessment = Assessment(
        subject_id=data['subject_id'],
        name=data['name'],
        weight=float(data['weight']),
        score=score
    )
    db.session.add(new_assessment)
    db.session.commit()
    return jsonify(new_assessment.to_dict()), 201

@app.route('/api/assessments/<int:id>', methods=['DELETE'])
def delete_assessment(id):
    assessment = Assessment.query.get_or_404(id)
    db.session.delete(assessment)
    db.session.commit()
    return '', 204

if __name__ == '__main__':
    app.run(debug=True)
