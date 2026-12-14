import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/gamification/pet_model.dart';

void main() {
  test('bond survives a JSON round-trip', () {
    final pet = PetModel(lastInteractedAt: DateTime(2026), bond: 7);
    final restored = PetModel.fromJson(pet.toJson());

    expect(restored.bond, 7);
    expect(restored.copyWith(bond: 12).bond, 12);
  });

  test('bond defaults to 0 when absent from legacy payloads', () {
    expect(PetModel.fromJson(const {}).bond, 0);
  });
}
