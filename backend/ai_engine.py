# Rule-based AI Engine for Fitness and Health Recommendations

def calculate_bmi(weight_kg, height_cm):
    """Calculate BMI and return its category and numeric value."""
    if not weight_kg or not height_cm:
        return 0, "Unknown"
    height_m = height_cm / 100.0
    bmi_val = round(weight_kg / (height_m * height_m), 1)
    
    if bmi_val < 18.5:
        category = "Underweight"
    elif bmi_val < 25.0:
        category = "Healthy Weight"
    elif bmi_val < 30.0:
        category = "Overweight"
    else:
        category = "Obese"
        
    return bmi_val, category

def calculate_tdee(gender, age, weight_kg, height_cm, activity_level="moderate"):
    """
    Calculate Basal Metabolic Rate (BMR) and Total Daily Energy Expenditure (TDEE).
    Uses the Mifflin-St Jeor Equation.
    """
    # Base BMR calculation
    if gender.lower() == "male":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    elif gender.lower() == "female":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age - 161
    else:
        # Default/unisex average BMR
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age - 78
        
    multipliers = {
        "sedentary": 1.2,
        "light": 1.375,
        "moderate": 1.55,
        "active": 1.725
    }
    
    factor = multipliers.get(activity_level.lower(), 1.55)
    tdee = bmr * factor
    return round(bmr), round(tdee)

def generate_recommendations(age, weight_kg, height_cm, fitness_goal, gender="Male"):
    """
    Generate customized daily calorie goals, macronutrient splits, 
    healthy meal suggestions, and workout recommendations based on user details.
    """
    bmi, bmi_category = calculate_bmi(weight_kg, height_cm)
    bmr, tdee = calculate_tdee(gender, age, weight_kg, height_cm)
    
    # Calculate calorie target and macro splits based on fitness goal
    # Protein: 4 kcal/g, Carbs: 4 kcal/g, Fat: 9 kcal/g
    if fitness_goal == "Weight Loss":
        calorie_target = max(1200, tdee - 500) # Safe minimum calories
        # High protein, moderate/low carbs to preserve muscle
        p_pct, c_pct, f_pct = 0.35, 0.35, 0.30
    elif fitness_goal == "Weight Gain":
        calorie_target = tdee + 500
        # High carbs, moderate protein
        p_pct, c_pct, f_pct = 0.25, 0.50, 0.25
    elif fitness_goal == "Muscle Gain":
        calorie_target = tdee + 300
        # Very high protein, moderate carbs
        p_pct, c_pct, f_pct = 0.35, 0.45, 0.20
    else: # Maintain Fitness
        calorie_target = tdee
        # Balanced macros
        p_pct, c_pct, f_pct = 0.25, 0.45, 0.30
        
    calorie_target = round(calorie_target)
    
    protein_g = round((calorie_target * p_pct) / 4)
    carbs_g = round((calorie_target * c_pct) / 4)
    fat_g = round((calorie_target * f_pct) / 9)
    
    # Generate structured meal recommendations
    meals = {
        "Weight Loss": [
            {"type": "Breakfast", "food": "Spinach & Egg White Scramble with 1 slice Whole Wheat Toast", "calories": 300, "protein": 24, "carbs": 18, "fat": 12},
            {"type": "Lunch", "food": "Grilled Chicken Caesar Salad (light Greek yogurt dressing)", "calories": 400, "protein": 35, "carbs": 12, "fat": 15},
            {"type": "Snack", "food": "Sliced Apple with 1 tbsp Almond Butter", "calories": 180, "protein": 4, "carbs": 22, "fat": 9},
            {"type": "Dinner", "food": "Baked Salmon, Roasted Asparagus, & 1/2 cup Quinoa", "calories": 450, "protein": 38, "carbs": 28, "fat": 18}
        ],
        "Weight Gain": [
            {"type": "Breakfast", "food": "Oatmeal with Whole Milk, Banana, Honey, Peanut Butter, & Chia Seeds", "calories": 650, "protein": 22, "carbs": 85, "fat": 24},
            {"type": "Lunch", "food": "Double Beef Burger or Tofu Teriyaki Bowl with Jasmine Rice and Avocado", "calories": 800, "protein": 42, "carbs": 100, "fat": 28},
            {"type": "Snack", "food": "Greek Yogurt with Mixed Berries, Granola, & Handful of Walnuts", "calories": 350, "protein": 18, "carbs": 40, "fat": 15},
            {"type": "Dinner", "food": "Ribeye Steak or Baked Tempeh with Mashed Sweet Potatoes & Sauteed Broccoli", "calories": 750, "protein": 48, "carbs": 70, "fat": 32}
        ],
        "Muscle Gain": [
            {"type": "Breakfast", "food": "3 Whole Eggs, 3 Turkey Bacon strips, & Oatmeal with Blueberries", "calories": 500, "protein": 36, "carbs": 42, "fat": 20},
            {"type": "Lunch", "food": "Lean Ground Turkey with Brown Rice, Black Beans, & Mixed Greens", "calories": 600, "protein": 45, "carbs": 65, "fat": 14},
            {"type": "Snack", "food": "Whey Protein Shake with 1 Frozen Banana and Oats", "calories": 350, "protein": 32, "carbs": 45, "fat": 5},
            {"type": "Dinner", "food": "Pan-Seared Tuna Steak or Lentil Bowl with Quinoa, Broccoli, & Olive Oil", "calories": 550, "protein": 42, "carbs": 50, "fat": 16}
        ],
        "Maintain Fitness": [
            {"type": "Breakfast", "food": "Greek Yogurt Parfait with Honey, Berries, and Pumpkin Seeds", "calories": 350, "protein": 20, "carbs": 45, "fat": 10},
            {"type": "Lunch", "food": "Turkey Breast, Cheese, & Avocado Wrap in Whole Wheat Tortilla", "calories": 500, "protein": 35, "carbs": 40, "fat": 18},
            {"type": "Snack", "food": "Hummus with Carrots, Cucumber, and Whole Wheat Pita chips", "calories": 220, "protein": 8, "carbs": 30, "fat": 8},
            {"type": "Dinner", "food": "Grilled Garlic Shrimp with Whole Wheat Pasta & Zucchini Noodles", "calories": 480, "protein": 36, "carbs": 55, "fat": 12}
        ]
    }
    
    # Generate structured workout recommendations
    workouts = {
        "Weight Loss": [
            {"exercise": "Jumping Jacks / Light Jog", "category": "Cardio", "duration": 10, "instructions": "Warm up sequence"},
            {"exercise": "Bodyweight Squats", "category": "Strength", "duration": 12, "instructions": "3 sets of 15 reps. Focus on depth"},
            {"exercise": "Incline Push-ups / Knee Push-ups", "category": "Strength", "duration": 10, "instructions": "3 sets of 12 reps. Keep core tight"},
            {"exercise": "High Intensity Interval Training (HIIT) Circuit", "category": "Cardio", "duration": 15, "instructions": "30s Burpees, 30s Mountain Climbers, 30s rest. Repeat 5 times"},
            {"exercise": "Full Body Static Stretching", "category": "Flexibility", "duration": 8, "instructions": "Hold each major muscle group stretch for 30s"}
        ],
        "Weight Gain": [
            {"exercise": "Light Jump Rope / Dynamic Arms Swings", "category": "Cardio", "duration": 5, "instructions": "Warm up to get blood flowing"},
            {"exercise": "Dumbbell goblet Squats", "category": "Strength", "duration": 15, "instructions": "4 sets of 8-10 reps. Focus on heavy load"},
            {"exercise": "Dumbbell Floor Press", "category": "Strength", "duration": 12, "instructions": "3 sets of 8-10 reps. Keep elbows at 45 degrees"},
            {"exercise": "Bent-over Dumbbell Rows", "category": "Strength", "duration": 12, "instructions": "3 sets of 8-10 reps. Drive elbows up"},
            {"exercise": "Plank to Push-up Transitions", "category": "Strength", "duration": 8, "instructions": "3 sets of 45 seconds"},
            {"exercise": "Cobra Stretch & Child's Pose", "category": "Flexibility", "duration": 5, "instructions": "Relax lumbar spine and shoulders"}
        ],
        "Muscle Gain": [
            {"exercise": "Dynamic Mobility Stretches", "category": "Flexibility", "duration": 5, "instructions": "Hip openers, shoulder circles"},
            {"exercise": "Barbell / Heavy Dumbbell Squats", "category": "Strength", "duration": 15, "instructions": "4 sets of 8 reps (75-80% 1RM)"},
            {"exercise": "Standard Push-ups or Bench Press", "category": "Strength", "duration": 12, "instructions": "4 sets of 8-12 reps"},
            {"exercise": "Pull-ups / Lat Pulldown", "category": "Strength", "duration": 12, "instructions": "4 sets of 8-10 reps. Focus on slow descent"},
            {"exercise": "Dumbbell Shoulder Press", "category": "Strength", "duration": 10, "instructions": "3 sets of 10 reps"},
            {"exercise": "Hanging Leg Raises", "category": "Strength", "duration": 8, "instructions": "3 sets of 12 reps"}
        ],
        "Maintain Fitness": [
            {"exercise": "Brisk Walk / Light Jogging", "category": "Cardio", "duration": 15, "instructions": "Elevate heart rate to moderate zone"},
            {"exercise": "Bodyweight Squats & Lunges", "category": "Strength", "duration": 10, "instructions": "3 sets of 12 reps of each"},
            {"exercise": "Push-ups", "category": "Strength", "duration": 10, "instructions": "3 sets of 12-15 reps"},
            {"exercise": "Supermans & Bird-Dogs", "category": "Strength", "duration": 10, "instructions": "3 sets of 15 reps. Strengthen lower back & core"},
            {"exercise": "Yoga Flow (Sun Salutations)", "category": "Flexibility", "duration": 10, "instructions": "Continuous movement linking breath to posture"}
        ]
    }
    
    return {
        "bmi": bmi,
        "bmi_category": bmi_category,
        "bmr": bmr,
        "tdee": tdee,
        "calorie_target": calorie_target,
        "macros": {
            "protein": protein_g,
            "carbs": carbs_g,
            "fat": fat_g
        },
        "meals": meals.get(fitness_goal, meals["Maintain Fitness"]),
        "workouts": workouts.get(fitness_goal, workouts["Maintain Fitness"])
    }
