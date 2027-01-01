import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:zevu_app/main.dart';

void main() {
  testWidgets('shows Zevu chat screen', (tester) async {
    await tester.pumpWidget(const ZevuApp());
    expect(find.text('Zevu AI'), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);
    expect(find.byIcon(Icons.send), findsOneWidget);
  });
}
