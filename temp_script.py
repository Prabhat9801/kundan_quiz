import json

questions_data = [
    {"id": "phy_optics_lenses_optical_instruments_q1", "question": "एक converging lens की focal length 20 cm है। यदि object distance 60 cm है, तो image distance क्या होगी? (Thin lens formula: 1/f = 1/u + 1/v)", "options": ["30 cm", "40 cm", "50 cm", "60 cm"], "correctIndex": 0, "explanation": "Thin lens formula का उपयोग करें:\n1/f = 1/u + 1/v\n1/20 = 1/60 + 1/v\n1/v = 1/20 - 1/60 = (3 - 1)/60 = 2/60 = 1/30\nv = 30 cm\nImage real, inverted, और diminished है।"},
    {"id": "phy_optics_lenses_optical_instruments_q2", "question": "Diverging lens के लिए कौन सा कथन सत्य है?", "options": ["हमेशा virtual, erect, और diminished image बनाता है", "हमेशा real image बनाता है", "फोकस distance हमेशा positive होती है", "Magnification हमेशा 1 से अधिक होती है"], "correctIndex": 0, "explanation": "Diverging lens (concave lens) की विशेषताएं:\n- हमेशा virtual image बनाता है\n- Image हमेशा erect (सीधा) होता है\n- Image हमेशा diminished (छोटा) होता है\n- Focal length negative होती है"},
    {"id": "phy_optics_lenses_optical_instruments_q3", "question": "एक lens की power -5 diopters है। इसकी focal length क्या है?", "options": ["-0.2 m", "-0.5 m", "+0.2 m", "+0.5 m"], "correctIndex": 0, "explanation": "Power = 1/f (जहाँ f meters में है)\nP = -5 D\nf = 1/P = 1/(-5) = -0.2 m = -20 cm\nNegative focal length diverging lens को दर्शाती है।"},
    {"id": "phy_optics_lenses_optical_instruments_q4", "question": "Magnification की परिभाषा क्या है?", "options": ["m = image height / object height = -v/u", "m = object height / image height", "m = focal length / object distance", "m = image distance / focal length"], "correctIndex": 0, "explanation": "Linear magnification (m) = image height / object height = -v/u\nNegative sign convention:\n- Negative m = real, inverted image\n- Positive m = virtual, erect image\n|m| > 1 = enlarged image\n|m| < 1 = diminished image"},
    {"id": "phy_optics_lenses_optical_instruments_q5", "question": "एक converging lens से 40 cm की दूरी पर एक object रखा गया है। अगर focal length 15 cm है, तो magnification क्या होगी?", "options": ["-0.6", "-1.2", "+0.6", "+1.2"], "correctIndex": 0, "explanation": "Step 1: Image distance find करें\n1/f = 1/u + 1/v\n1/15 = 1/40 + 1/v\n1/v = 1/15 - 1/40 = (8 - 3)/120 = 5/120 = 1/24\nv = 24 cm\n\nStep 2: Magnification calculate करें\nm = -v/u = -24/40 = -0.6"}
]

# Output first 5 questions only for testing
with open("C:\\Users\\ACER\\Desktop\\quiz-ITI\\public\\questions\\Physics_Unit7_Light_Optics\\optics_lenses_optical_instruments_test.json", "w", encoding="utf8") as f:
    json.dump(questions_data, f, ensure_ascii=False, indent=2)
    
print("Test file created successfully with 5 sample questions!")
