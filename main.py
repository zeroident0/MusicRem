import argparse
import sys
from processor import MusicRemover

def main():
    parser = argparse.ArgumentParser(description="Remove music from videos but keep vocals (Halal version)")
    parser.add_argument("input", help="Path to the input video file")
    parser.add_argument("-o", "--output", default="output", help="Output directory (default: output)")
    parser.add_argument("-k", "--keep-temp", action="store_true", help="Keep temporary files after processing")
    
    args = parser.parse_args()
    
    remover = MusicRemover(output_dir=args.output)
    
    try:
        output_file = remover.process_video(args.input)
        print(f"\nProcessing complete!")
        print(f"Output file: {output_file}")
    except Exception as e:
        print(f"\nError: {e}")
        sys.exit(1)
    finally:
        if not args.keep_temp:
            remover.cleanup()

if __name__ == "__main__":
    main()
