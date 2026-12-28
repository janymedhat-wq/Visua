"""Helper for user scripts: from visua_api import show"""
import os
import cv2

def show(before, after):
    """Send an original and a processed image to the before/after slider."""
    os.makedirs("outputs", exist_ok=True)
    for name, image in (("before", before), ("after", after)):
        if image is None or not cv2.imwrite(f"outputs/{name}.png", image):
            raise ValueError(f"show(): the '{name}' image is empty or could not be saved")
