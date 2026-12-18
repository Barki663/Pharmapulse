import 'package:flutter/material.dart';
import 'expenses_api.dart';

class ExpensesScreen extends StatefulWidget {
  const ExpensesScreen({super.key, this.user});
  final Map<String, dynamic>? user;
  @override
  State<ExpensesScreen> createState() => _ExpensesScreenState();
}

class _ExpensesScreenState extends State<ExpensesScreen> {
  final api = ExpensesApi();
  late String month;
  Map<String, dynamic>? calendar;
  Map<String, dynamic>? summary;
  List<Map<String, dynamic>> claims = [];
  List<Map<String, dynamic>> pending = [];
  bool loading = true;
  String? error;
  bool get isAdmin => widget.user?['role'] == 'COMPANY_ADMIN';

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    month = '${now.year}-${now.month.toString().padLeft(2, '0')}';
    load();
  }

  Future<void> load() async {
    setState(() { loading = true; error = null; });
    try {
      final values = await Future.wait([
        api.pending(),
        if (isAdmin) api.summary(month) else api.calendar(month),
        if (!isAdmin) api.mine(month),
      ]);
      if (!mounted) return;
      setState(() {
        pending = (values[0] as List).cast<Map<String, dynamic>>();
        if (isAdmin) { summary = values[1] as Map<String, dynamic>; calendar = null; claims = []; }
        else { calendar = values[1] as Map<String, dynamic>; claims = (values[2] as List).cast<Map<String, dynamic>>(); summary = null; }
        loading = false;
      });
    } catch (e) { if (mounted) setState(() { error = e.toString(); loading = false; }); }
  }

  Future<void> review(String id, String decision) async {
    try { await api.review(id, decision); await load(); }
    catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()))); }
  }


  Future<void> configurePolicy() async {
    String designation = 'MR';
    final local = TextEditingController(text: '0');
    final extra = TextEditingController(text: '0');
    final rate = TextEditingController(text: '0');
    final approvers = TextEditingController(text: 'ASM,RSM,COMPANY_ADMIN');
    final form = GlobalKey<FormState>();
    final saved = await showDialog<bool>(context: context, builder: (dialogContext) => StatefulBuilder(builder: (context, update) => AlertDialog(
      title: const Text('Expense policy'),
      content: Form(key: form, child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
        DropdownButtonFormField<String>(value: designation, decoration: const InputDecoration(labelText: 'Designation'), items: const [DropdownMenuItem(value: 'MR', child: Text('MR / SPO')), DropdownMenuItem(value: 'ASM', child: Text('ASM')), DropdownMenuItem(value: 'RSM', child: Text('RSM'))], onChanged: (v) => update(() { designation = v ?? designation; approvers.text = designation == 'MR' ? 'ASM,RSM,COMPANY_ADMIN' : designation == 'ASM' ? 'RSM,COMPANY_ADMIN' : 'COMPANY_ADMIN'; })),
        TextFormField(controller: local, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Local daily allowance (PKR)')),
        TextFormField(controller: extra, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Additional outstation allowance (PKR)')),
        TextFormField(controller: rate, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Mileage rate per km (PKR)')),
        TextFormField(controller: approvers, decoration: const InputDecoration(labelText: 'Approval order', helperText: 'Comma-separated; must finish with COMPANY_ADMIN')),
      ]))),
      actions: [TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('Cancel')), FilledButton(onPressed: () async { final l = double.tryParse(local.text); final e = double.tryParse(extra.text); final r = double.tryParse(rate.text); if (l == null || e == null || r == null || l < 0 || e < 0 || r < 0) return; try { await api.setPolicy({'designation': designation, 'localDailyAllowance': l, 'outstationExtraAllowance': e, 'perKmRate': r, 'approverRoles': approvers.text.split(',').map((x) => x.trim()).where((x) => x.isNotEmpty).toList(), 'effectiveFrom': DateTime.now().toIso8601String().substring(0, 10)}); if (dialogContext.mounted) Navigator.pop(dialogContext, true); } catch (e) { if (dialogContext.mounted) ScaffoldMessenger.of(dialogContext).showSnackBar(SnackBar(content: Text(e.toString()))); } }, child: const Text('Save policy'))],
    )));
    if (saved == true) load();
  }

  Future<void> addExpense() async {
    final amount = TextEditingController();
    final description = TextEditingController();
    final start = TextEditingController();
    final end = TextEditingController();
    final km = TextEditingController();
    String category = 'FUEL_TRANSPORT';
    String duty = 'LOCAL';
    DateTime date = DateTime.now();
    final form = GlobalKey<FormState>();
    final saved = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, builder: (sheetContext) => StatefulBuilder(builder: (context, update) => Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(context).viewInsets.bottom + 20),
      child: Form(key: form, child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('New expense claim', style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(value: category, decoration: const InputDecoration(labelText: 'Category'), items: const [DropdownMenuItem(value: 'FUEL_TRANSPORT', child: Text('Fuel / transport')), DropdownMenuItem(value: 'FOOD', child: Text('Food')), DropdownMenuItem(value: 'HOTEL_ACCOMMODATION', child: Text('Hotel / accommodation')), DropdownMenuItem(value: 'OTHER', child: Text('Other'))], onChanged: (v) => update(() => category = v ?? category)),
        DropdownButtonFormField<String>(value: duty, decoration: const InputDecoration(labelText: 'Duty type'), items: const [DropdownMenuItem(value: 'LOCAL', child: Text('Local')), DropdownMenuItem(value: 'OUTSTATION', child: Text('Outstation'))], onChanged: (v) => update(() => duty = v ?? duty)),
        ListTile(contentPadding: EdgeInsets.zero, title: Text('Expense date: ${date.toIso8601String().substring(0, 10)}'), trailing: const Icon(Icons.calendar_month), onTap: () async { final d = await showDatePicker(context: context, initialDate: date, firstDate: DateTime(date.year, date.month, 1), lastDate: DateTime(date.year, date.month + 1, 0)); if (d != null) update(() => date = d); }),
        TextFormField(controller: amount, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: const InputDecoration(labelText: 'Expense amount (PKR)'), validator: (v) => (double.tryParse(v ?? '') == null || double.parse(v!) < 0) ? 'Enter a valid amount' : null),
        TextFormField(controller: start, decoration: const InputDecoration(labelText: 'Start station')),
        TextFormField(controller: end, decoration: const InputDecoration(labelText: 'End station')),
        TextFormField(controller: km, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: const InputDecoration(labelText: 'Kilometres')),
        TextFormField(controller: description, decoration: const InputDecoration(labelText: 'Notes / travel details')),
        const SizedBox(height: 16),
        FilledButton(onPressed: () async { if (!form.currentState!.validate()) return; try { await api.create({'expenseDate': date.toIso8601String().substring(0, 10), 'category': category, 'dutyType': duty, 'amount': double.parse(amount.text), 'startStation': start.text, 'endStation': end.text, 'kilometers': double.tryParse(km.text), 'description': description.text}); if (sheetContext.mounted) Navigator.pop(sheetContext, true); } catch (e) { if (sheetContext.mounted) ScaffoldMessenger.of(sheetContext).showSnackBar(SnackBar(content: Text(e.toString()))); } }, child: const Text('Submit claim')),
      ]))),
    )));
    if (saved == true) load();
  }

  @override
  Widget build(BuildContext context) {
    final days = (calendar?['days'] as List? ?? const []).cast<Map<String, dynamic>>();
    return Scaffold(
      appBar: AppBar(title: const Text('Expense management'), actions: [IconButton(onPressed: load, icon: const Icon(Icons.refresh))]),
      floatingActionButton: isAdmin ? null : FloatingActionButton.extended(onPressed: addExpense, icon: const Icon(Icons.add), label: const Text('Add expense')),
      body: loading ? const Center(child: CircularProgressIndicator()) : error != null ? Center(child: Text(error!)) : RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(16), children: [
        if (isAdmin) ...[
          Card(child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('Company expense summary • $month', style: Theme.of(context).textTheme.titleMedium), const SizedBox(height: 8), Text('PKR ${summary?['totalClaims'] ?? 0}', style: Theme.of(context).textTheme.headlineMedium), Text('Claims: ${summary?['claimCount'] ?? 0}'), Text('Pending: PKR ${summary?['pending'] ?? 0}'), Text('Approved: PKR ${summary?['approved'] ?? 0}'), Text('Rejected: PKR ${summary?['rejected'] ?? 0}'), const SizedBox(height: 10), OutlinedButton.icon(onPressed: configurePolicy, icon: const Icon(Icons.tune), label: const Text('Configure expense policy'))]))),
          const SizedBox(height: 12),
        ] else ...[
          Card(child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('Monthly claims • $month', style: Theme.of(context).textTheme.titleMedium), const SizedBox(height: 8), Text('PKR ${calendar?['monthlyTotal'] ?? 0}', style: Theme.of(context).textTheme.headlineMedium), Text((calendar?['locked'] == true) ? 'Previous month — entries are locked' : 'Current month — entries can be submitted')]))),
          const SizedBox(height: 12), Text('Expense calendar', style: Theme.of(context).textTheme.titleMedium), const SizedBox(height: 8),
          GridView.builder(shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), itemCount: days.length, gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 7, childAspectRatio: 1.05, crossAxisSpacing: 5, mainAxisSpacing: 5), itemBuilder: (context, i) { final d = days[i]; final status = d['status']; final color = status == 'APPROVED' ? Colors.green : status == 'REJECTED' ? Colors.red : status == 'PENDING' || status == 'MIXED' ? Colors.orange : Theme.of(context).colorScheme.surfaceContainerHighest; return Container(decoration: BoxDecoration(color: color.withOpacity(.18), border: Border.all(color: color), borderRadius: BorderRadius.circular(8)), child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [Text(d['date'].toString().substring(8), style: const TextStyle(fontWeight: FontWeight.bold)), Text(status == 'NO_ENTRY' ? '—' : '${d['entries']}', style: Theme.of(context).textTheme.labelSmall)])); }),
          const SizedBox(height: 16), Text('My claims', style: Theme.of(context).textTheme.titleMedium),
          ...claims.map((c) => Card(child: ListTile(title: Text('${c['category']} • PKR ${c['totalClaim']}'), subtitle: Text('${c['expenseDate'].toString().substring(0, 10)} • ${c['dutyType']}'), trailing: Text(c['status'].toString())))),
        ],
        if (pending.isNotEmpty) ...[
          const SizedBox(height: 16), Text('Claims awaiting your review', style: Theme.of(context).textTheme.titleMedium),
          ...pending.map((c) => Card(child: ListTile(title: Text('${c['person']?['user']?['fullName'] ?? 'Employee'} • PKR ${c['totalClaim']}'), subtitle: Text('${c['category']} • ${c['expenseDate'].toString().substring(0, 10)}'), trailing: Wrap(spacing: 4, children: [IconButton(tooltip: 'Approve', onPressed: () => review(c['id'], 'APPROVE'), icon: const Icon(Icons.check_circle, color: Colors.green)), IconButton(tooltip: 'Reject', onPressed: () => review(c['id'], 'REJECT'), icon: const Icon(Icons.cancel, color: Colors.red))])))),
        ],
      ])),
    );
  }
}
