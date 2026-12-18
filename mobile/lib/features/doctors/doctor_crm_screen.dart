import 'package:flutter/material.dart';
import 'doctor_api.dart';

class DoctorCrmScreen extends StatefulWidget {
  const DoctorCrmScreen({super.key});
  @override
  State<DoctorCrmScreen> createState() => _DoctorCrmScreenState();
}

class _DoctorCrmScreenState extends State<DoctorCrmScreen> {
  final _api = DoctorApi();
  final _search = TextEditingController();
  List<Map<String, dynamic>> _doctors = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() { super.initState(); _load(); }
  @override
  void dispose() { _search.dispose(); super.dispose(); }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try { final rows = await _api.list(query: _search.text); if (mounted) setState(() => _doctors = rows); }
    catch (e) { if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', '')); }
    finally { if (mounted) setState(() => _loading = false); }
  }

  Future<void> _addDoctor() async {
    final formKey = GlobalKey<FormState>();
    final name = TextEditingController();
    final specialty = TextEditingController();
    final clinic = TextEditingController();
    final city = TextEditingController();
    final phone = TextEditingController();
    String potential = 'C';
    final saved = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (sheetContext) => StatefulBuilder(builder: (context, setSheetState) => Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(context).viewInsets.bottom + 20),
      child: Form(key: formKey, child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('Add doctor', style: Theme.of(context).textTheme.titleLarge), const SizedBox(height: 16),
        _field(name, 'Doctor name'), _field(specialty, 'Specialty'), _field(clinic, 'Clinic / hospital', required: false),
        _field(city, 'City', required: false), _field(phone, 'Phone', required: false, keyboard: TextInputType.phone),
        const SizedBox(height: 8), DropdownButtonFormField<String>(value: potential, decoration: const InputDecoration(labelText: 'Potential', border: OutlineInputBorder()), items: const [DropdownMenuItem(value: 'A', child: Text('A – High')), DropdownMenuItem(value: 'B', child: Text('B – Medium')), DropdownMenuItem(value: 'C', child: Text('C – Standard'))], onChanged: (v) => setSheetState(() => potential = v ?? 'C')),
        const SizedBox(height: 16), FilledButton(onPressed: () async { if (formKey.currentState!.validate()) Navigator.pop(sheetContext, true); }, child: const Text('Continue')),
      ]))),
    )));
    if (saved == true && mounted) {
      try {
        await _api.create({'fullName': name.text.trim(), 'specialty': specialty.text.trim(), 'clinicName': clinic.text.trim().isEmpty ? null : clinic.text.trim(), 'city': city.text.trim().isEmpty ? null : city.text.trim(), 'phone': phone.text.trim().isEmpty ? null : phone.text.trim(), 'potential': potential});
        await _load();
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Doctor profile created')));
      } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); }
    }
    name.dispose(); specialty.dispose(); clinic.dispose(); city.dispose(); phone.dispose();
  }

  Widget _field(TextEditingController controller, String label, {bool required = true, TextInputType? keyboard}) => Padding(
    padding: const EdgeInsets.only(bottom: 12), child: TextFormField(controller: controller, keyboardType: keyboard, decoration: InputDecoration(labelText: label, border: const OutlineInputBorder()), validator: (v) => required && (v == null || v.trim().length < 2) ? 'Enter $label' : null));

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Doctor CRM')),
    floatingActionButton: FloatingActionButton.extended(onPressed: _addDoctor, icon: const Icon(Icons.person_add_alt_1), label: const Text('Add doctor')),
    body: Column(children: [
      Padding(padding: const EdgeInsets.fromLTRB(16, 12, 16, 8), child: TextField(controller: _search, textInputAction: TextInputAction.search, onSubmitted: (_) => _load(), decoration: InputDecoration(hintText: 'Search name, specialty or clinic', prefixIcon: const Icon(Icons.search), suffixIcon: IconButton(onPressed: _load, icon: const Icon(Icons.arrow_forward)), border: OutlineInputBorder(borderRadius: BorderRadius.circular(14))))),
      Expanded(child: _loading ? const Center(child: CircularProgressIndicator()) : _error != null ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(_error!, textAlign: TextAlign.center))) : _doctors.isEmpty ? const Center(child: Text('No doctors found')) : RefreshIndicator(onRefresh: _load, child: ListView.separated(padding: const EdgeInsets.fromLTRB(16, 8, 16, 90), itemCount: _doctors.length, separatorBuilder: (_, __) => const SizedBox(height: 8), itemBuilder: (context, index) {
        final doctor = _doctors[index];
        final assignment = (doctor['assignments'] as List?)?.isNotEmpty == true ? (doctor['assignments'] as List).first as Map : null;
        final employee = assignment?['person']?['user']?['fullName'] ?? 'Unassigned';
        return Card(child: ListTile(leading: CircleAvatar(child: Text((doctor['potential'] ?? 'C').toString())), title: Text(doctor['fullName'] ?? 'Doctor', style: const TextStyle(fontWeight: FontWeight.w700)), subtitle: Text('${doctor['specialty'] ?? ''} • ${doctor['clinicName'] ?? doctor['hospitalName'] ?? 'Clinic not set'}\n${doctor['doctorCode']} • ${doctor['city'] ?? ''}\nAssigned: $employee'), isThreeLine: true, trailing: const Icon(Icons.chevron_right))); 
      }))),
    ]),
  );
}
