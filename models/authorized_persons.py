# models/authorized_persons.py
import os
import json
import cv2
import numpy as np
import face_recognition
from datetime import datetime
import hashlib

class AuthorizedPersonDB:
    def __init__(self, db_path='data/authorized_persons.json'):
        """Initialize authorized persons database"""
        self.db_path = db_path
        self.data_dir = 'data/authorized_faces'
        self.persons = {}
        self.load_database()
        
        # Create data directory if not exists
        os.makedirs(self.data_dir, exist_ok=True)
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        
    def load_database(self):
        """Load authorized persons from JSON file"""
        try:
            if os.path.exists(self.db_path):
                with open(self.db_path, 'r') as f:
                    self.persons = json.load(f)
                print(f"✅ Loaded {len(self.persons)} authorized persons")
            else:
                self.persons = {}
                print("📁 Created new authorized persons database")
        except Exception as e:
            print(f"❌ Error loading database: {e}")
            self.persons = {}
    
    def save_database(self):
        """Save authorized persons to JSON file"""
        try:
            os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
            with open(self.db_path, 'w') as f:
                json.dump(self.persons, f, indent=2)
            return True
        except Exception as e:
            print(f"❌ Error saving database: {e}")
            return False
    
    def get_face_encoding(self, image_path):
        """Extract face encoding from image with better accuracy"""
        try:
            # Load image
            image = face_recognition.load_image_file(image_path)
            
            # Get face locations with more precise model
            face_locations = face_recognition.face_locations(image, model='hog')
            
            if len(face_locations) == 0:
                return None
                
            # Get face encodings with more precise model and jitter for better accuracy
            face_encodings = face_recognition.face_encodings(image, face_locations, num_jitters=10)
            
            if len(face_encodings) > 0:
                return face_encodings[0]
            else:
                return None
                
        except Exception as e:
            print(f"❌ Error getting face encoding: {e}")
            return None
    
    def add_person(self, name, image_path, metadata=None):
        """
        Add a new authorized person
        
        Args:
            name: Person's name
            image_path: Path to face image
            metadata: Additional info (email, role, etc.)
        
        Returns:
            Dictionary with result
        """
        try:
            # Get face encoding
            face_encoding = self.get_face_encoding(image_path)
            
            if face_encoding is None:
                return {
                    'success': False,
                    'error': 'No face detected in the image'
                }
            
            # Generate unique ID
            person_id = hashlib.md5(f"{name}_{datetime.now()}".encode()).hexdigest()[:8]
            
            # Save face image
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            image_filename = f"{person_id}_{timestamp}.jpg"
            image_save_path = os.path.join(self.data_dir, image_filename)
            
            # Copy image
            import shutil
            shutil.copy2(image_path, image_save_path)
            
            # Convert encoding to list for JSON storage
            encoding_list = face_encoding.tolist()
            
            # Store person data
            self.persons[person_id] = {
                'id': person_id,
                'name': name,
                'face_image': image_filename,
                'face_encoding': encoding_list,
                'added_date': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                'metadata': metadata or {}
            }
            
            self.save_database()
            
            return {
                'success': True,
                'person_id': person_id,
                'name': name,
                'message': f"Person '{name}' added successfully"
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
    
    def get_all_persons(self):
        """Get list of all authorized persons"""
        persons_list = []
        for pid, data in self.persons.items():
            person_copy = data.copy()
            # Remove encoding from response (too large)
            if 'face_encoding' in person_copy:
                del person_copy['face_encoding']
            persons_list.append(person_copy)
        
        return {
            'success': True,
            'count': len(persons_list),
            'persons': persons_list
        }
    
    def get_person(self, person_id):
        """Get person by ID"""
        if person_id in self.persons:
            person_copy = self.persons[person_id].copy()
            if 'face_encoding' in person_copy:
                del person_copy['face_encoding']
            return {
                'success': True,
                'person': person_copy
            }
        return {
            'success': False,
            'error': 'Person not found'
        }
    
    def remove_person(self, person_id):
        """Remove person by ID"""
        if person_id in self.persons:
            # Delete face image
            face_image = self.persons[person_id].get('face_image')
            if face_image:
                image_path = os.path.join(self.data_dir, face_image)
                if os.path.exists(image_path):
                    os.remove(image_path)
            
            # Remove from database
            del self.persons[person_id]
            self.save_database()
            
            return {
                'success': True,
                'message': 'Person removed successfully'
            }
        
        return {
            'success': False,
            'error': 'Person not found'
        }
    
    def verify_face(self, captured_image_path, tolerance=0.5):
        """
        Verify if captured face matches any authorized person
        
        Args:
            captured_image_path: Path to captured face image
            tolerance: Matching threshold (lower = stricter) - changed from 0.6 to 0.5
        
        Returns:
            Dictionary with verification result
        """
        try:
            # Get encoding of captured face
            captured_encoding = self.get_face_encoding(captured_image_path)
            
            if captured_encoding is None:
                return {
                    'success': False,
                    'verified': False,
                    'error': 'No face detected in captured image',
                    'face_detected': False
                }
            
            # Compare with all authorized persons
            best_match = None
            best_distance = float('inf')
            
            for person_id, person_data in self.persons.items():
                stored_encoding = np.array(person_data['face_encoding'])
                
                # Calculate face distance (lower = better match)
                distance = face_recognition.face_distance([stored_encoding], captured_encoding)[0]
                
                if distance < best_distance:
                    best_distance = distance
                    best_match = person_id
            
            # Check if match is within tolerance
            if best_match and best_distance <= tolerance:
                person = self.persons[best_match]
                # Calculate confidence percentage (0-100%)
                confidence = max(0, min(100, (1 - best_distance) * 100))
                
                # Reject if confidence below 50%
                if confidence < 50:
                    return {
                        'success': True,
                        'verified': False,
                        'face_detected': True,
                        'message': f'Confidence too low ({confidence:.1f}%). Please try again with better lighting.',
                        'confidence': confidence,
                        'best_match_person': person['name'],
                        'best_match_distance': float(best_distance)
                    }
                
                return {
                    'success': True,
                    'verified': True,
                    'person_id': best_match,
                    'person_name': person['name'],
                    'confidence': confidence,
                    'distance': float(best_distance),
                    'face_detected': True,
                    'message': f"Verified as {person['name']} with {confidence:.1f}% confidence"
                }
            else:
                return {
                    'success': True,
                    'verified': False,
                    'face_detected': True,
                    'message': 'No matching authorized person found',
                    'best_match_distance': float(best_distance) if best_match != float('inf') else None
                }
                
        except Exception as e:
            return {
                'success': False,
                'verified': False,
                'error': str(e)
            }

# Quick test
if __name__ == "__main__":
    db = AuthorizedPersonDB()
    print("✅ Authorized Person DB ready")
    print(f"📊 Total persons: {len(db.persons)}")