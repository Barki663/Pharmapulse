import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';

class FieldOperationsApi {
  FieldOperationsApi({http.Client? client, FlutterSecureStorage? storage})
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

  Future<dynamic> _request(String method, String path, {Map<String, dynamic>? body, Map<String, String>? query}) async {
    final uri = Uri.parse('$_baseUrl$path').replace(queryParameters: query);
    final headers = await _headers();
    late http.Response response;
    if (method == 'GET') {
      response = await _client.get(uri, headers: headers).timeout(const Duration(seconds: 20));
    } else {
      response = await _client.post(uri, headers: headers, body: jsonEncode(body ?? const {})).timeout(const Duration(seconds: 20));
    }
    final decoded = response.body.isEmpty ? <String, dynamic>{} : jsonDecode(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final message = decoded is Map ? decoded['message'] : null;
      throw Exception(message is String ? message : 'Field operations request failed');
    }
    return decoded;
  }

  Future<Map<String, dynamic>> today() async => Map<String, dynamic>.from(await _request('GET', '/company/field/today'));

  Future<Map<String, dynamic>> savePlan({required List<String> doctorIds, required int chemistCount, required int newDoctorCount, required String routeNotes}) async =>
      Map<String, dynamic>.from(await _request('POST', '/company/field/daily-plan', body: {
        'plannedDoctorIds': doctorIds,
        'plannedChemistCount': chemistCount,
        'plannedNewDoctorCount': newDoctorCount,
        'routeNotes': routeNotes,
        'submit': true,
      }));

  Future<Map<String, dynamic>> _attendance(String action, double latitude, double longitude, double? accuracyMeters) async =>
      Map<String, dynamic>.from(await _request('POST', '/company/field/attendance/$action', body: {
        'latitude': latitude,
        'longitude': longitude,
        if (accuracyMeters != null) 'accuracyMeters': accuracyMeters,
        'clientMutationId': const Uuid().v4(),
      }));

  Future<Map<String, dynamic>> checkIn({required double latitude, required double longitude, double? accuracyMeters}) =>
      _attendance('check-in', latitude, longitude, accuracyMeters);

  Future<Map<String, dynamic>> checkOut({required double latitude, required double longitude, double? accuracyMeters}) =>
      _attendance('check-out', latitude, longitude, accuracyMeters);

  Future<Map<String, dynamic>> reviewReport(String id, {required String decision, String? note}) async => Map<String, dynamic>.from(await _request('POST', '/company/field/daily-reports/$id/review', body: {'decision': decision, 'note': note}));

  Future<List<Map<String, dynamic>>> reports({String? date}) async {
    final result = await _request('GET', '/company/field/daily-reports', query: date == null ? null : {'date': date});
    return (result as List).cast<Map<String, dynamic>>();
  }
}
