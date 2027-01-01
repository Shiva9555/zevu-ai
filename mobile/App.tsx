import React, { useEffect, useState } from 'react';
import { Alert, Button, FlatList, Linking, SafeAreaView, Text, TextInput, View } from 'react-native';

const API = process.env.EXPO_PUBLIC_ZEVU_API_URL ?? 'http://localhost:8000';
const TOKEN = process.env.EXPO_PUBLIC_ZEVU_API_TOKEN ?? '';
type Approval = { id: string; action: string; summary: string; status: string };

async function call(path: string, init: RequestInit = {}) {
  const r = await fetch(API + path, { ...init, headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}), ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}

export default function App() {
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const load = async () => { try { setApprovals(await call('/approvals?status=pending')); } catch (e) { Alert.alert('Could not load approvals', String(e)); } };
  useEffect(() => { load(); }, []);
  const submit = async () => { await call('/tasks', { method: 'POST', body: JSON.stringify({ title, prompt }) }); setTitle(''); setPrompt(''); Alert.alert('Task queued'); };
  const decide = async (id: string, verb: 'approve' | 'reject') => { await call(`/approvals/${id}/${verb}`, { method: 'POST', body: JSON.stringify({ decided_by: 'mobile-owner' }) }); load(); };
  return (
    <SafeAreaView style={{ flex: 1, padding: 20, gap: 12 }}>
      <Text style={{ fontSize: 28, fontWeight: '700' }}>Zevu AI</Text>
      <TextInput placeholder="Task title" value={title} onChangeText={setTitle} style={{ borderWidth: 1, padding: 10 }} />
      <TextInput placeholder="What should the agent do?" value={prompt} onChangeText={setPrompt} multiline style={{ borderWidth: 1, padding: 10, minHeight: 80 }} />
      <Button title="Queue task" onPress={submit} disabled={!title || !prompt} />
      <Text style={{ fontSize: 20, fontWeight: '600' }}>Pending approvals</Text>
      <Button title="Refresh approvals" onPress={load} />
      <FlatList data={approvals} keyExtractor={(a) => a.id} ListEmptyComponent={<Text>No pending approvals.</Text>} renderItem={({ item }) => (
        <View style={{ borderWidth: 1, padding: 12, marginVertical: 6, gap: 6 }}>
          <Text style={{ fontWeight: '700' }}>{item.action}</Text><Text>{item.summary}</Text>
          <Button title="Approve" onPress={() => decide(item.id, 'approve')} />
          <Button title="Reject" color="#b00020" onPress={() => decide(item.id, 'reject')} />
        </View>)} />
      <Button title="Privacy policy" onPress={() => Linking.openURL('https://github.com/Shiva9555/zevu-ai/blob/main/privacy.html')} />
    </SafeAreaView>
  );
}
