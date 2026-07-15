import datetime
import jwt
import bcrypt
from flask import Flask, request, jsonify
from flask_cors import CORS
from bson import ObjectId
from database import init_db, get_db_connection
from ai_engine import generate_recommendations, calculate_bmi

app = Flask(__name__)
CORS(app)  # Enable Cross-Origin Resource Sharing for frontend compatibility

SECRET_KEY = "super-secret-fitness-key-value-32-characters"

# --- MONGODB SERIALIZATION HELPERS ---

def serialize_doc(doc):
    """Converts MongoDB document keys and ObjectId instances to JSON serializable formats."""
    if not doc:
        return None
    doc = dict(doc)
    if '_id' in doc:
        doc['id'] = str(doc['_id'])
        del doc['_id']
    for key, val in doc.items():
        if isinstance(val, ObjectId):
            doc[key] = str(val)
        elif isinstance(val, (datetime.datetime, datetime.date)):
            doc[key] = val.isoformat()
    return doc

def serialize_docs(docs):
    """Converts a collection of MongoDB documents to JSON serializable formats."""
    return [serialize_doc(d) for d in docs]

# Helper decorator for checking JWT token
def token_required(f):
    def decorator(*args, **kwargs):
        token = None
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            if auth_header.startswith("Bearer "):
                token = auth_header.split(" ")[1]
        
        if not token:
            return jsonify({'message': 'Token is missing!'}), 401
        
        try:
            data = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
            db = get_db_connection()
            user = db.users.find_one({'_id': ObjectId(data['user_id'])})
            if not user:
                return jsonify({'message': 'Invalid user token!'}), 401
            current_user = serialize_doc(user)
        except Exception as e:
            return jsonify({'message': f'Token is invalid or expired! Error: {str(e)}'}), 401
            
        return f(current_user, *args, **kwargs)
    
    decorator.__name__ = f.__name__
    return decorator

# --- AUTH ENDPOINTS ---

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    
    # Extract age, weight, and height
    age = data.get('age')
    weight = data.get('weight')
    height = data.get('height')
    
    if not username or not email or not password:
        return jsonify({'message': 'Please provide username, email, and password.'}), 400
        
    if age is None or weight is None or height is None:
        return jsonify({'message': 'Please provide age, weight, and height.'}), 400
        
    try:
        age_int = int(age)
        weight_float = float(weight)
        height_float = float(height)
    except (ValueError, TypeError):
        return jsonify({'message': 'Age, weight, and height must be valid numbers.'}), 400
        
    db = get_db_connection()
    # Check if user already exists
    existing_user = db.users.find_one({
        '$or': [
            {'email': email},
            {'username': username}
        ]
    })
    if existing_user:
        return jsonify({'message': 'Username or email already exists!'}), 409
        
    # Hash password
    password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    try:
        user_doc = {
            'username': username,
            'email': email,
            'password_hash': password_hash,
            'gender': data.get('gender', 'Male'),
            'age': age_int,
            'weight': weight_float,
            'height': height_float,
            'fitness_goal': 'Maintain Fitness',
            'created_at': datetime.datetime.now(datetime.timezone.utc)
        }
        result = db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)
        
        # Seed some default daily metrics for today to make UI pretty out of the box
        today = datetime.date.today().strftime('%Y-%m-%d')
        bmi, _ = calculate_bmi(weight_float, height_float)
        db.daily_metrics.update_one(
            {'user_id': user_id, 'date': today},
            {'$setOnInsert': {
                'steps': 2500,
                'calories_burned': 150,
                'water_intake': 500,
                'heart_rate': 72,
                'sleep_hours': 7.5,
                'weight': weight_float,
                'bmi': bmi
            }},
            upsert=True
        )
        
        # Seed default habits checklist for today
        habits_list = ["Drink 3L Water", "Sleep 8 Hours", "Walk 10k Steps", "Stretching Routine", "Eat Healthy Meals"]
        for h in habits_list:
            db.habits.update_one(
                {'user_id': user_id, 'date': today, 'habit_name': h},
                {'$setOnInsert': {'completed': 0}},
                upsert=True
            )
            
        return jsonify({'message': 'User registered successfully!'}), 201
    except Exception as e:
        return jsonify({'message': f'Failed to create user. Error: {str(e)}'}), 500

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    
    if not email or not password:
        return jsonify({'message': 'Please provide email and password.'}), 400
        
    db = get_db_connection()
    user = db.users.find_one({'email': email})
    
    if not user:
        return jsonify({'message': 'Incorrect email or password!'}), 401
        
    if bcrypt.checkpw(password.encode('utf-8'), user['password_hash'].encode('utf-8')):
        token = jwt.encode({
            'user_id': str(user['_id']),
            'exp': datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=24)
        }, SECRET_KEY, algorithm="HS256")
        
        serialized_user = serialize_doc(user)
        return jsonify({
            'token': token,
            'user': serialized_user
        })
    else:
        return jsonify({'message': 'Incorrect email or password!'}), 401


# --- PROFILE ENDPOINTS ---

@app.route('/api/user/profile', methods=['GET', 'POST'])
@token_required
def profile(current_user):
    db = get_db_connection()
    user_id_obj = ObjectId(current_user['id'])
    
    if request.method == 'GET':
        user = db.users.find_one({'_id': user_id_obj})
        return jsonify(serialize_doc(user))
        
    elif request.method == 'POST':
        data = request.get_json()
        
        # Build update document with defaults
        update_data = {
            'gender': data.get('gender', current_user.get('gender', 'Male')),
            'age': int(data.get('age', current_user.get('age', 25))),
            'weight': float(data.get('weight', current_user.get('weight', 70.0))),
            'height': float(data.get('height', current_user.get('height', 170.0))),
            'fitness_goal': data.get('fitness_goal', current_user.get('fitness_goal', 'Maintain Fitness'))
        }
        
        db.users.update_one({'_id': user_id_obj}, {'$set': update_data})
        
        # Update/insert weight & bmi in daily metrics for today
        today = datetime.date.today().strftime('%Y-%m-%d')
        bmi, _ = calculate_bmi(update_data['weight'], update_data['height'])
        
        db.daily_metrics.update_one(
            {'user_id': current_user['id'], 'date': today},
            {'$set': {'weight': update_data['weight'], 'bmi': bmi}},
            upsert=True
        )
        
        updated_user = db.users.find_one({'_id': user_id_obj})
        return jsonify(serialize_doc(updated_user))


# --- METRICS ENDPOINTS ---

@app.route('/api/metrics', methods=['GET', 'POST'])
@token_required
def metrics(current_user):
    db = get_db_connection()
    today = datetime.date.today().strftime('%Y-%m-%d')
    
    if request.method == 'GET':
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        
        if start_date and end_date:
            cursor = db.daily_metrics.find({
                'user_id': current_user['id'],
                'date': {'$gte': start_date, '$lte': end_date}
            }).sort('date', 1)
            rows = list(cursor)
        else:
            # Query or seed today's entry
            row = db.daily_metrics.find_one({'user_id': current_user['id'], 'date': today})
            if not row:
                bmi, _ = calculate_bmi(current_user['weight'], current_user['height'])
                db.daily_metrics.update_one(
                    {'user_id': current_user['id'], 'date': today},
                    {'$setOnInsert': {
                        'steps': 0,
                        'calories_burned': 0,
                        'water_intake': 0,
                        'heart_rate': 72,
                        'sleep_hours': 0.0,
                        'weight': current_user['weight'],
                        'bmi': bmi
                    }},
                    upsert=True
                )
                row = db.daily_metrics.find_one({'user_id': current_user['id'], 'date': today})
            rows = [row]
            
        return jsonify(serialize_docs(rows))
        
    elif request.method == 'POST':
        data = request.get_json()
        date = data.get('date', today)
        reset_steps = data.get('reset_steps', False)
        reset_water = data.get('reset_water', False)
        
        row = db.daily_metrics.find_one({'user_id': current_user['id'], 'date': date})
        
        # Incoming update values
        steps = data.get('steps')
        calories_burned = data.get('calories_burned')
        water_intake = data.get('water_intake')
        heart_rate = data.get('heart_rate')
        sleep_hours = data.get('sleep_hours')
        weight = data.get('weight')
        
        if row:
            new_steps = 0 if reset_steps else (row.get('steps', 0) + int(steps) if steps is not None else row.get('steps', 0))
            new_cal = row.get('calories_burned', 0) + int(calories_burned) if calories_burned is not None else row.get('calories_burned', 0)
            new_water = 0 if reset_water else (row.get('water_intake', 0) + int(water_intake) if water_intake is not None else row.get('water_intake', 0))
            new_hr = int(heart_rate) if heart_rate is not None else row.get('heart_rate', 72)
            new_sleep = float(sleep_hours) if sleep_hours is not None else row.get('sleep_hours', 0.0)
            new_weight = float(weight) if weight is not None else row.get('weight', current_user['weight'])
            
            h = current_user['height']
            new_bmi = round(new_weight / ((h/100) * (h/100)), 1) if new_weight else row.get('bmi', 24.2)
            
            db.daily_metrics.update_one(
                {'user_id': current_user['id'], 'date': date},
                {'$set': {
                    'steps': new_steps,
                    'calories_burned': new_cal,
                    'water_intake': new_water,
                    'heart_rate': new_hr,
                    'sleep_hours': new_sleep,
                    'weight': new_weight,
                    'bmi': new_bmi
                }}
            )
        else:
            w = float(weight) if weight is not None else current_user['weight']
            h = current_user['height']
            bmi = round(w / ((h/100) * (h/100)), 1)
            
            db.daily_metrics.insert_one({
                'user_id': current_user['id'],
                'date': date,
                'steps': 0 if reset_steps else (int(steps) if steps is not None else 0),
                'calories_burned': int(calories_burned) if calories_burned is not None else 0,
                'water_intake': 0 if reset_water else (int(water_intake) if water_intake is not None else 0),
                'heart_rate': int(heart_rate) if heart_rate is not None else 72,
                'sleep_hours': float(sleep_hours) if sleep_hours is not None else 0.0,
                'weight': w,
                'bmi': bmi
            })
                  
        updated_row = db.daily_metrics.find_one({'user_id': current_user['id'], 'date': date})
        return jsonify(serialize_doc(updated_row))


# --- HABITS ENDPOINTS ---

@app.route('/api/habits', methods=['GET', 'POST'])
@token_required
def habits(current_user):
    db = get_db_connection()
    today = datetime.date.today().strftime('%Y-%m-%d')
    date = request.args.get('date', today)
    
    # Ensure default habits checklist is created
    default_habits = ["Drink 3L Water", "Sleep 8 Hours", "Walk 10k Steps", "Stretching Routine", "Eat Healthy Meals"]
    for h in default_habits:
        db.habits.update_one(
            {'user_id': current_user['id'], 'date': date, 'habit_name': h},
            {'$setOnInsert': {'completed': 0}},
            upsert=True
        )
    
    if request.method == 'GET':
        cursor = db.habits.find({'user_id': current_user['id'], 'date': date})
        return jsonify(serialize_docs(cursor))
        
    elif request.method == 'POST':
        data = request.get_json()
        habit_name = data.get('habit_name')
        completed = data.get('completed')  # 0 or 1
        
        if habit_name is None or completed is None:
            return jsonify({'message': 'Missing habit_name or completed status.'}), 400
            
        db.habits.update_one(
            {'user_id': current_user['id'], 'date': date, 'habit_name': habit_name},
            {'$set': {'completed': int(completed)}}
        )
        
        cursor = db.habits.find({'user_id': current_user['id'], 'date': date})
        return jsonify(serialize_docs(cursor))


# --- MEAL PLANNER ENDPOINTS ---

@app.route('/api/meals', methods=['GET', 'POST', 'DELETE'])
@token_required
def meals(current_user):
    db = get_db_connection()
    today = datetime.date.today().strftime('%Y-%m-%d')
    date = request.args.get('date', today)
    
    if request.method == 'GET':
        cursor = db.meals.find({'user_id': current_user['id'], 'date': date})
        return jsonify(serialize_docs(cursor))
        
    elif request.method == 'POST':
        data = request.get_json()
        meal_type = data.get('meal_type')
        food_name = data.get('food_name')
        calories = int(data.get('calories', 0))
        protein = float(data.get('protein', 0.0))
        carbs = float(data.get('carbs', 0.0))
        fat = float(data.get('fat', 0.0))
        meal_date = data.get('date', date)
        
        if not meal_type or not food_name:
            return jsonify({'message': 'Missing meal_type or food_name.'}), 400
            
        db.meals.insert_one({
            'user_id': current_user['id'],
            'date': meal_date,
            'meal_type': meal_type,
            'food_name': food_name,
            'calories': calories,
            'protein': protein,
            'carbs': carbs,
            'fat': fat
        })
        
        cursor = db.meals.find({'user_id': current_user['id'], 'date': meal_date})
        return jsonify(serialize_docs(cursor))
        
    elif request.method == 'DELETE':
        meal_id = request.args.get('id')
        if not meal_id:
            return jsonify({'message': 'Missing meal id.'}), 400
            
        db.meals.delete_one({'_id': ObjectId(meal_id), 'user_id': current_user['id']})
        cursor = db.meals.find({'user_id': current_user['id'], 'date': date})
        return jsonify(serialize_docs(cursor))


# --- WORKOUT PLANNER ENDPOINTS ---

@app.route('/api/workouts', methods=['GET', 'POST', 'PUT', 'DELETE'])
@token_required
def workouts(current_user):
    db = get_db_connection()
    today = datetime.date.today().strftime('%Y-%m-%d')
    date = request.args.get('date', today)
    
    if request.method == 'GET':
        cursor = db.workouts.find({'user_id': current_user['id'], 'date': date})
        return jsonify(serialize_docs(cursor))
        
    elif request.method == 'POST':
        data = request.get_json()
        exercise_name = data.get('exercise_name')
        category = data.get('category', 'Strength')
        duration = int(data.get('duration', 0))
        calories_burned = int(data.get('calories_burned', 0))
        workout_date = data.get('date', date)
        
        if not exercise_name:
            return jsonify({'message': 'Missing exercise_name.'}), 400
            
        db.workouts.insert_one({
            'user_id': current_user['id'],
            'date': workout_date,
            'exercise_name': exercise_name,
            'category': category,
            'duration': duration,
            'calories_burned': calories_burned,
            'completed': 0
        })
        
        cursor = db.workouts.find({'user_id': current_user['id'], 'date': workout_date})
        return jsonify(serialize_docs(cursor))
        
    elif request.method == 'PUT':
        # Mark workout as complete
        data = request.get_json()
        workout_id = data.get('id')
        completed = data.get('completed')  # 0 or 1
        
        if workout_id is None or completed is None:
            return jsonify({'message': 'Missing workout_id or completed status.'}), 400
            
        workout_id_obj = ObjectId(workout_id)
        
        # If completing, get the calories burned and log them in daily metrics
        if int(completed) == 1:
            workout = db.workouts.find_one({'_id': workout_id_obj, 'user_id': current_user['id']})
            if workout and workout.get('completed', 0) == 0:
                cals = workout.get('calories_burned', 0)
                w_date = workout.get('date')
                
                db.daily_metrics.update_one(
                    {'user_id': current_user['id'], 'date': w_date},
                    {'$inc': {'calories_burned': cals}},
                    upsert=True
                )
        
        db.workouts.update_one(
            {'_id': workout_id_obj, 'user_id': current_user['id']},
            {'$set': {'completed': int(completed)}}
        )
        
        cursor = db.workouts.find({'user_id': current_user['id'], 'date': date})
        return jsonify(serialize_docs(cursor))

    elif request.method == 'DELETE':
        workout_id = request.args.get('id')
        if not workout_id:
            return jsonify({'message': 'Missing workout id.'}), 400
            
        db.workouts.delete_one({'_id': ObjectId(workout_id), 'user_id': current_user['id']})
        cursor = db.workouts.find({'user_id': current_user['id'], 'date': date})
        return jsonify(serialize_docs(cursor))


# --- AI PLANNER ENDPOINT ---

@app.route('/api/ai/recommendations', methods=['GET'])
@token_required
def ai_recommendations(current_user):
    recs = generate_recommendations(
        age=current_user['age'],
        weight_kg=current_user['weight'],
        height_cm=current_user['height'],
        fitness_goal=current_user['fitness_goal'],
        gender=current_user['gender']
    )
    return jsonify(recs)


if __name__ == '__main__':
    # Build database and start Flask app
    init_db()
    app.run(host='0.0.0.0', port=5000, debug=True)
