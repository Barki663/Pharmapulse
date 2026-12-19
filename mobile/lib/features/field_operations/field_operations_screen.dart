import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import '../doctors/doctor_api.dart';
import 'field_operations_api.dart';

class FieldOperationsScreen extends StatefulWidget {
  const FieldOperationsScreen({super.key, this.user});
  final Map<String, dynamic>? user;
  @override
  State<FieldOperationsScreen> createState() => _FieldOperationsScreenState();
}

class _FieldOperationsScreenState extends State<FieldOperationsScreen> {
  final _api = FieldOperationsApi();
  final _doctorApi = DoctorApi();
  Map<String, dynamic>? _today;
  List<Map<String, dynamic>> _doctors = [];
  List<Map<String, dynamic>> _reports = [];
  bool _loading = true;
  bool _savingPlan = false;
  bool _attendanceBusy = false;
  String? _error;

  @override
  void initState() { super.initState(); _load(); }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final role = widget.user?['role']?.toString() ?? '';
      if (role == 'COMPANY_ADMIN') {
        final rows = await _api.reports();
        if (mounted) setState(() => _reports = rows);
      } else {
        final values = await Future.wait([_api.today(), _doctorApi.list()]);
        if (!mounted) return;
        setState(() { _today = values[0] as Map<String, dynamic>; _doctors = values[1] as List<Map<String, dynamic>>; });
        if (role == 'ASM' || role == 'RSM') { final rows = await _api.reports(); if (mounted) setState(() => _reports = rows); }
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally { if (mounted) setState(() => _loading = false); }
  }

  Future<Position> _position() async {
    if (!await Geolocator.isLocationServiceEnabled()) throw Exception('Turn on location services to continue.');
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) permission = await Geolocator.requestPermission();
    if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
      throw Exception('Location permission is required to record attendance. Enable it in app settings.');
    }
    return Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 20)));
  }

  Future<void> _attend({required bool checkIn}) async {
    setState(() => _attendanceBusy = true);
    try {
      final pos = await _position();
      if (checkIn) {
        await _api.checkIn(latitude: pos.latitude, longitude: pos.longitude, accuracyMeters: pos.accuracy);
      } else {
        await _api.checkOut(latitude: pos.latitude, longitude: pos.longitude, accuracyMeters: pos.accuracy);
      }
      await _load();
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(checkIn ? 'Checked in' : 'Checked out. Your daily report has been generated.')));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))));
    } finally {
      if (mounted) setState(() => _attendanceBusy = false);
    }
  }

  Future<void> _editPlan() async {
    final current = _today?['plan'] as Map<String, dynamic>?;
    final selected = <String>{...((current?['plannedDoctorIds'] as List?)?.map((e) => e.toString()) ?? const <String>[])};
    final chemists = TextEditingController(text: '${current?['plannedChemistCount'] ?? 0}');
    final newDoctors = TextEditingController(text: '${current?['plannedNewDoctorCount'] ?? 0}');
    final notes = TextEditingController(text: '${current?['routeNotes'] ?? ''}');
    final saved = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (sheetContext) => StatefulBuilder(builder: (context, setSheetState) => Padding(
      padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(context).viewInsets.bottom + 20),
      child: SizedBox(height: MediaQuery.of(context).size.height * .78, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('Today’s field plan', style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 8),
        Text('Select planned doctors', style: Theme.of(context).textTheme.titleSmall),
        Expanded(child: _doctors.isEmpty ? const Center(child: Text('No doctors available in your CRM scope.')) : ListView.builder(itemCount: _doctors.length, itemBuilder: (_, i) {
          final doctor = _doctors[i]; final id = doctor['id'].toString();
          return CheckboxListTile(value: selected.contains(id), onChanged: (v) => setSheetState(() { if (v == true) { selected.add(id); } else { selected.remove(id); } }), title: Text(doctor['fullName'] ?? 'Doctor'), subtitle: Text('${doctor['specialty'] ?? ''} • ${doctor['doctorCode'] ?? ''}'), dense: true);
        })),
        Row(children: [Expanded(child: TextField(controller: chemists, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Chemist target', border: OutlineInputBorder()))), const SizedBox(width: 10), Expanded(child: TextField(controller: newDoctors, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'New doctor target', border: OutlineInputBorder())))]),
        const SizedBox(height: 10),
        TextField(controller: notes, maxLines: 2, decoration: const InputDecoration(labelText: 'Route / plan notes', border: OutlineInputBorder())),
        const SizedBox(height: 12),
        FilledButton(onPressed: () => Navigator.pop(sheetContext, true), child: const Text('Submit daily plan')),
      ])),
    )));
    if (saved == true && mounted) {
      setState(() => _savingPlan = true);
      try {
        await _api.savePlan(doctorIds: selected.toList(), chemistCount: int.tryParse(chemists.text) ?? 0, newDoctorCount: int.tryParse(newDoctors.text) ?? 0, routeNotes: notes.text.trim());
        await _load();
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Daily plan submitted')));
      } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); }
      finally { if (mounted) setState(() => _savingPlan = false); }
    }
    chemists.dispose(); newDoctors.dispose(); notes.dispose();
  }

  Future<void> _review(Map<String, dynamic> report) async {
    final note = TextEditingController();
    final decision = await showDialog<String>(context: context, builder: (dialogContext) => AlertDialog(
      title: const Text('Review daily report'),
      content: TextField(controller: note, maxLines: 3, decoration: const InputDecoration(labelText: 'Review note (optional)', border: OutlineInputBorder())),
      actions: [TextButton(onPressed: () => Navigator.pop(dialogContext, 'REJECTED'), child: const Text('Reject')), FilledButton(onPressed: () => Navigator.pop(dialogContext, 'APPROVED'), child: const Text('Approve'))],
    ));
    if (decision != null) {
      try { await _api.reviewReport(report['id'].toString(), decision: decision, note: note.text.trim()); await _load(); if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Report ${decision.toLowerCase()}'))); }
      catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); }
    }
    note.dispose();
  }

  Widget _metric(String label, String value, IconData icon) => Expanded(child: Card(child: Padding(padding: const EdgeInsets.all(14), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Icon(icon, color: Theme.of(context).colorScheme.primary), const SizedBox(height: 8), Text(value, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold)), Text(label, style: Theme.of(context).textTheme.bodySmall)]))));

  @override
  Widget build(BuildContext context) {
    final attendance = _today?['attendance'] as Map<String, dynamic>?;
    final plan = _today?['plan'] as Map<String, dynamic>?;
    final visits = (_today?['visits'] as List?) ?? const [];
    final report = _today?['report'] as Map<String, dynamic>?;
    return Scaffold(
      appBar: AppBar(title: const Text('Field Operations'), actions: [IconButton(onPressed: _loading ? null : _load, icon: const Icon(Icons.refresh))]),
      body: _loading ? const Center(child: CircularProgressIndicator()) : _error != null ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(_error!, textAlign: TextAlign.center))) : widget.user?['role'] == 'COMPANY_ADMIN' ? RefreshIndicator(onRefresh: _load, child: ListView(padding: const EdgeInsets.all(16), children: [Text('Daily Activity Reports', style: Theme.of(context).textTheme.titleLarge), const SizedBox(height: 10), if (_reports.isEmpty) const Text('No daily reports found for today.'), ..._reports.map((r) => Card(child: ListTile(title: Text(r['person']?['user']?['fullName'] ?? 'Employee'), subtitle: Text('${r['status']} • ${r['workDate']}'), trailing: r['status'] == 'PENDING_ADMIN' ? IconButton(icon: const Icon(Icons.rate_review_outlined), onPressed: () => _review(r)) : const Icon(Icons.chevron_right))))])) : RefreshIndicator(onRefresh: _load, child: ListView(padding: const EdgeInsets.all(16), children: [
        if (_reports.isNotEmpty && (widget.user?['role'] == 'ASM' || widget.user?['role'] == 'RSM')) ...[Text('Team DAR review queue', style: Theme.of(context).textTheme.titleMedium), ..._reports.where((r) => r['status'] == (widget.user?['role'] == 'ASM' ? 'PENDING_ASM' : 'PENDING_RSM')).map((r) => Card(child: ListTile(title: Text(r['person']?['user']?['fullName'] ?? 'Employee'), subtitle: Text('${r['status']} • ${r['workDate']}'), trailing: IconButton(icon: const Icon(Icons.rate_review_outlined), onPressed: () => _review(r))))), const SizedBox(height: 8)],
        Text('Today • ${_today?['workDate'] ?? ''}', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 12),
        Row(children: [_metric('Doctor visits', '${visits.length}', Icons.medical_services_outlined), const SizedBox(width: 8), _metric('Planned doctors', '${(plan?['plannedDoctorIds'] as List?)?.length ?? 0}', Icons.event_note), const SizedBox(width: 8), _metric('Attendance', attendance == null ? '—' : (attendance['checkOutAt'] == null ? 'In' : 'Out'), Icons.fingerprint)]),
        const SizedBox(height: 12),
        Card(child: ListTile(leading: const Icon(Icons.fact_check_outlined), title: const Text('Attendance record'), subtitle: Text(attendance == null ? 'No check-in recorded today' : 'Check-in: ${attendance['checkInAt']}\nCheck-out: ${attendance['checkOutAt'] ?? 'Pending'}\nVerification: ${attendance['verificationStatus']}'))),
        if (attendance == null || attendance['checkOutAt'] == null)
          Padding(padding: const EdgeInsets.only(bottom: 8), child: FilledButton.icon(
            onPressed: _attendanceBusy ? null : () => _attend(checkIn: attendance == null),
            icon: _attendanceBusy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : Icon(attendance == null ? Icons.login_rounded : Icons.logout_rounded),
            label: Text(attendance == null ? 'Check in with GPS' : 'Check out with GPS'),
          )),
        Card(child: ListTile(leading: const Icon(Icons.route_outlined), title: const Text('Daily plan'), subtitle: Text(plan == null ? 'No daily plan submitted' : '${(plan['plannedDoctorIds'] as List?)?.length ?? 0} doctors • ${plan['plannedChemistCount']} chemists • ${plan['plannedNewDoctorCount']} new doctors\nStatus: ${plan['status']}'), trailing: const Icon(Icons.chevron_right), onTap: plan?['status'] == 'SUBMITTED' ? null : _editPlan)),
        Card(child: ListTile(leading: const Icon(Icons.assignment_turned_in_outlined), title: const Text('Daily Activity Report'), subtitle: Text(report == null ? 'DAR is generated automatically after evening checkout.' : 'Status: ${report['status']}\nSubmitted: ${report['submittedAt']}'))),
        const SizedBox(height: 8),
        OutlinedButton.icon(onPressed: _savingPlan || plan?['status'] == 'SUBMITTED' ? null : _editPlan, icon: const Icon(Icons.edit_calendar_outlined), label: Text(_savingPlan ? 'Saving plan…' : 'Create / update today’s plan')),
        const SizedBox(height: 12),
        const Card(child: Padding(padding: EdgeInsets.all(14), child: Text('Attendance records your GPS location at check-in and check-out only. Selfie verification is not connected yet, so records are marked for manager review.'))),
        const SizedBox(height: 12),
        Text('Today’s doctor visits', style: Theme.of(context).textTheme.titleMedium),
        if (visits.isEmpty) const Padding(padding: EdgeInsets.all(16), child: Text('No doctor visits recorded yet.')),
        ...visits.map((visit) => Card(child: ListTile(leading: const Icon(Icons.location_on_outlined), title: Text(visit['doctor']?['fullName'] ?? 'Doctor visit'), subtitle: Text('${visit['doctor']?['specialty'] ?? ''} • ${visit['visitedAt']}\n${visit['summary'] ?? 'No visit notes'}')))),
      ])),
    );
  }
}
