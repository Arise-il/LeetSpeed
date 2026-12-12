import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';

type DifficultyLevel = 'easy' | 'medium' | 'hard';

@ValidatorConstraint({
  name: 'paragraphDifficulty',
  async: false,
})
export class ParagraphDifficultyValidator
  implements ValidatorConstraintInterface {

  validate(text: unknown, args: ValidationArguments): boolean {
    if (typeof text !== 'string' || !text.trim()) {
      return false;
    }

    const { difficulty } = args.object as {
      difficulty: DifficultyLevel;
    };

    const words = text.match(/\p{L}+/gu) ?? [];

    if (words.length === 0) {
      return false;
    }

    const length = text.length;
    const wordCount = words.length;

    const averageWordLength =
      words.reduce((total, word) => total + word.length, 0)
      / wordCount;

    const longestWord = Math.max(
      ...words.map(word => word.length),
    );

    const hasNumbers = /\d/.test(text);

    const punctuationCount =
      (text.match(/[,;:!?'"()\-]/g) ?? []).length;

    const longWords =
      words.filter(word => word.length >= 10).length;

    const hasComplexSymbols = /[@#$%&*+=/\\[\]{}<>_]/.test(text);

    let complexity = 0;

    if (averageWordLength >= 5.5) complexity += 2;
    if (longWords >= 3) complexity += 2;
    if (longestWord >= 12) complexity += 2;
    if (hasNumbers) complexity += 2;
    if (punctuationCount >= 4) complexity += 1;
    if (hasComplexSymbols) complexity += 2;
    if (wordCount >= 30) complexity += 1;

    switch (difficulty) {

      case 'easy':
        return (
          length >= 40 &&
          length <= 150 &&
          wordCount >= 8 &&
          averageWordLength <= 5.5 &&
          longestWord <= 10 &&
          !hasNumbers &&
          !hasComplexSymbols &&
          /^[\p{L}\p{M} .,!?]+$/u.test(text) &&
          complexity < 3
        );

      case 'medium':
        return (
          length >= 80 &&
          length <= 300 &&
          wordCount >= 15 &&
          averageWordLength <= 7 &&
          longestWord <= 18 &&
          !hasComplexSymbols &&
          complexity >= 3 &&
          complexity < 6
        );

      case 'hard':
        return (
          length >= 120 &&
          length <= 600 &&
          wordCount >= 20 &&
          longestWord <= 35 &&
          complexity >= 6
        );

      default:
        return false;
    }
  }

  defaultMessage(args: ValidationArguments): string {
    const { difficulty } = args.object as {
      difficulty: DifficultyLevel;
    };

    return `Paragraph does not match the ${difficulty} difficulty requirements.`;
  }
}