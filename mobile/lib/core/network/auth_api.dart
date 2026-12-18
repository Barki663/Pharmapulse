import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class AuthApi {
  AuthApi({http.Client? client, FlutterSecureStorage? storage})
      : _client = client ?? http.Client(),
        _storage = storage ?? const FlutterSecureStorage();

  static const _baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );
  static const _tokenKey = 'pharmapulse_access_token';
  final http.Client _client;
  final FlutterSecureStorage _storage;

  Future<Map<String, dynamic>> login({
    required String password,
    String? identifier,
    String? employeeCode,
  }) async {
    final body = <String, dynamic>{'password': password};
    if (identifier != null && identifier.trim().isNotEmpty) {
      body['identifier'] = identifier.trim();
    }
    if (employeeCode != null && employeeCode.trim().isNotEmpty) {
      body['employeeCode'] = employeeCode.trim();
    }

    final response = await _client.post(
      Uri.parse('$_baseUrl/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(body),
    ).timeout(const Duration(seconds: 20));

    final decoded = response.body.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final message = decoded['message'];
      throw Exception(message is String ? message : 'Unable to sign in. Please try again.');
    }
    final token = decoded['accessToken'];
    if (token is! String || token.isEmpty) throw Exception('The server returned an invalid login response.');
    await _storage.write(key: _tokenKey, value: token);
    return decoded;
  }

  Future<Map<String, dynamic>?> restoreSession() async {
    final token = await _storage.read(key: _tokenKey);
    if (token == null || token.isEmpty) return null;
    final response = await _client.get(
      Uri.parse('$_baseUrl/auth/me'),
      headers: {'Authorization': 'Bearer $token'},
    ).timeout(const Duration(seconds: 15));
    if (response.statusCode != 200) {
      await signOut();
      return null;
    }
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  Future<void> signOut() => _storage.delete(key: _tokenKey);
  Future<String?> readToken() => _storage.read(key: _tokenKey);
}
