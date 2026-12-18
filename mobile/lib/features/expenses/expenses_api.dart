import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class ExpensesApi {
  ExpensesApi({http.Client? client, FlutterSecureStorage? storage})
      : _client = client ?? http.Client(),
        _storage = storage ?? const FlutterSecureStorage();
  static const _baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:3000/api/v1');
  static const _tokenKey = 'pharmapulse_access_token';
  final http.Client _client;
  final FlutterSecureStorage _storage;

  Future<dynamic> _request(String method, String path, {Map<String, dynamic>? body, Map<String, String>? query}) async {
    final token = await _storage.read(key: _tokenKey);
    if (token == null || token.isEmpty) throw Exception('Please sign in again.');
    final uri = Uri.parse('$_baseUrl$path').replace(queryParameters: query);
    final headers = {'Authorization': 'Bearer $token', 'Content-Type': 'application/json'};
    late http.Response response;
    if (method == 'GET') {
      response = await _client.get(uri, headers: headers).timeout(const Duration(seconds: 20));
    } else {
      response = await _client.post(uri, headers: headers, body: jsonEncode(body ?? const {})).timeout(const Duration(seconds: 20));
    }
    final data = response.body.isEmpty ? <String, dynamic>{} : jsonDecode(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(data is Map && data['message'] is String ? data['message'] : 'Expense request failed');
    }
    return data;
  }

  Future<Map<String, dynamic>> calendar(String month) async => Map<String, dynamic>.from(await _request('GET', '/company/expenses/calendar', query: {'month': month}));
  Future<List<Map<String, dynamic>>> mine(String month) async => (await _request('GET', '/company/expenses/mine', query: {'month': month}) as List).cast<Map<String, dynamic>>();
  Future<Map<String, dynamic>> create(Map<String, dynamic> expense) async => Map<String, dynamic>.from(await _request('POST', '/company/expenses', body: expense));
  Future<Map<String, dynamic>> resubmit(String id, Map<String, dynamic> expense) async => Map<String, dynamic>.from(await _request('POST', '/company/expenses/$id/resubmit', body: expense));
  Future<List<Map<String, dynamic>>> pending() async => (await _request('GET', '/company/expenses/pending') as List).cast<Map<String, dynamic>>();
  Future<Map<String, dynamic>> summary(String month) async => Map<String, dynamic>.from(await _request('GET', '/company/expenses/summary', query: {'month': month}));
  Future<Map<String, dynamic>> setPolicy(Map<String, dynamic> policy) async => Map<String, dynamic>.from(await _request('POST', '/company/expenses/policy', body: policy));
  Future<Map<String, dynamic>> review(String id, String decision, {String? note}) async => Map<String, dynamic>.from(await _request('POST', '/company/expenses/$id/review', body: {'decision': decision, 'note': note}));
}
