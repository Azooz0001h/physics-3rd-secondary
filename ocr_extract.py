# ocr_extract.py
# Usage: python ocr_extract.py "path/to/Physics_Arabic_Sec3.pdf" 20 50
# Extracts pages 20-50 (1-indexed) using Tesseract OCR with Arabic language

import sys
import fitz  # PyMuPDF
import pytesseract
from pdf2image import convert_from_path
from PIL import Image

def extract_pages(pdf_path, start_page, end_page):
    """
    Extract text from PDF pages using OCR.
    
    Args:
        pdf_path: Path to the PDF file
        start_page: 1-indexed start page
        end_page: 1-indexed end page (inclusive)
    """
    doc = fitz.open(pdf_path)
    total_pages = len(doc)
    
    # Validate page range
    start = max(1, start_page)
    end = min(total_pages, end_page)
    
    print(f"PDF has {total_pages} pages. Extracting pages {start}-{end}...")
    
    for i in range(start - 1, end):
        page = doc[i]
        # Render page at 300 DPI for good OCR quality
        pix = page.get_pixmap(dpi=300)
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        
        # OCR with Arabic language
        text = pytesseract.image_to_string(img, lang='ara')
        
        print(f"=== PAGE {i+1} ===")
        print(text)
        print()

if __name__ == "__main__":
    if len(sys.argv) != 4:
        print("Usage: python ocr_extract.py <pdf_path> <start_page> <end_page>")
        print("Example: python ocr_extract.py \"C:\\Users\\abdel\\Desktop\\Physics\\Physics_Arabic_Sec3.pdf\" 20 50")
        sys.exit(1)
    
    pdf_path = sys.argv[1]
    start_page = int(sys.argv[2])
    end_page = int(sys.argv[3])
    
    extract_pages(pdf_path, start_page, end_page)