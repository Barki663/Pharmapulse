import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class DoctorApi {
  DoctorApi({http.Client? client, FlutterSecureStorage? storage})
      : _client = client ?? http.Client(),
        _storage = storage ?? const FlutterSecureStorage();
  static const _baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:3000/api/v1');
  static const _tokenKey = 'pharmapulse_access_token';
  final http.Client _client;
  final FlutterSecureStorage _storage;

  Future<Map<String, String>> _headers() async {
    final token = await _storage.read(key: _tokenKey);
    if (token == null || token.isEmpty) throw Exception('Please sign in again.');
    return {'Authorization': 'Bearer $token', 'Content-Type': 'application/json'};
  }

  Future<List<Map<String, dynamic>>> list({String query = ''}) async {
    final uri = Uri.parse('$_baseUrl/company/doctors').replace(queryParameters: query.trim().isEmpty ? null : {'q': query.trim()});
    final response = await _client.get(uri, headers: await _headers()).timeout(const Duration(seconds: 20));
    final body = response.body.isEmpty ? <dynamic>[] : jsonDecode(response.body);
    if (response.statusCode != 200) throw Exception(body is Map ? (body['message'] ?? 'Unable to load doctors') : 'Unable to load doctors');
    return (body as List).cast<Map<String, dynamic>>();
  }

  Future<Map<String, dynamic>> create(Map<String, dynamic> values) async {
    final response = await _client.post(Uri.parse('$_baseUrl/company/doctors'), headers: await _headers(), body: jsonEncode(values)).timeout(const Duration(seconds: 20));
    final body = response.body.isEmpty ? <String, dynamic>{} : jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300) throw Exception(body['message'] ?? 'Unable to save doctor');
    return body;
  }
}
