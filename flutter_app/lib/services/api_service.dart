import 'dart:convert';

import 'package:http/http.dart' as http;

/// Talks to the Zevu backend. The Gemini key never lives in the app:
/// the backend holds it and proxies requests to Gemini.
class ApiService {
  ApiService({http.Client? client, String? baseUrl})
      : _client = client ?? http.Client(),
        baseUrl = baseUrl ??
            const String.fromEnvironment(
              'ZEVU_API_URL',
              // Android emulator alias for the host machine.
              defaultValue: 'http://10.0.2.2:8000',
            );

  final http.Client _client;
  final String baseUrl;

  Future<String> sendMessage(String message) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/chat'),
      headers: const {'Content-Type': 'application/json'},
      body: jsonEncode({'message': message}),
    );
    if (response.statusCode != 200) {
      throw Exception('Backend error ${response.statusCode}: ${response.body}');
    }
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return data['reply'] as String;
  }
}
