'use client'

import React, { useState, useCallback, useRef, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'

import { FiFileText, FiClock, FiCopy, FiCheck, FiEdit3, FiRefreshCw, FiSearch, FiChevronRight, FiPenTool, FiTarget, FiUsers, FiMessageSquare, FiHash, FiZap, FiBookOpen, FiChevronDown, FiChevronUp, FiTrash2, FiX, FiAlertCircle, FiActivity } from 'react-icons/fi'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

// --- Constants ---
const MANAGER_AGENT_ID = '69996670e3502b03b1c6e03d'
const STRATEGY_AGENT_ID = '6999665b1b86f70befdb248f'
const CONTENT_WRITER_AGENT_ID = '6999665b0fc64800c899bce7'
const STORAGE_KEY = 'socialcraft_history'

// --- Types ---
interface Post {
  variation_number: number
  variation_label: string
  post_content: string
  character_count: number
  hashtags: string[]
  hook_used: string
  cta_used: string
}

interface MessagingAngle {
  angle: string
  rationale: string
}

interface StrategySummary {
  messaging_angles: MessagingAngle[]
  tone_directives: string
  content_structure: string
}

interface HistorySession {
  id: string
  timestamp: string
  topic: string
  campaignGoal: string
  targetAudience: string
  brandGuidelines: string
  variations: number
  posts: Post[]
  strategySummary: StrategySummary | null
  qualityNotes: string
}

interface FormData {
  topic: string
  campaignGoal: string
  targetAudience: string
  brandGuidelines: string
  variations: number
  keyPoints: string
}

// --- Sample Data ---
const SAMPLE_POSTS: Post[] = [
  {
    variation_number: 1,
    variation_label: 'Storytelling Angle',
    post_content: 'Three years ago, our team was struggling with content creation. We spent hours crafting each post, only to see minimal engagement.\n\nThen we discovered something transformative: the power of strategic storytelling.\n\nHere is what changed everything:\n\n1. We stopped selling and started sharing\n2. Every post began with a human moment\n3. Data backed our narratives, not the other way around\n\nThe result? 340% increase in engagement. 5x more qualified leads.\n\nThe best content does not feel like content. It feels like a conversation worth having.',
    character_count: 478,
    hashtags: ['#ContentStrategy', '#Storytelling', '#LinkedInGrowth', '#B2BMarketing'],
    hook_used: 'Personal transformation story',
    cta_used: 'Implicit call to reflect and engage'
  },
  {
    variation_number: 2,
    variation_label: 'Data-Driven Insight',
    post_content: 'We analyzed 10,000 LinkedIn posts across 50 industries.\n\nThe findings challenged everything we thought we knew about B2B content:\n\n- Posts with personal anecdotes get 2.3x more comments\n- Question-based hooks outperform statements by 67%\n- Optimal post length: 1,200-1,600 characters\n- Posts published Tuesday-Thursday see 41% higher reach\n\nBut here is the real insight most people miss:\n\nConsistency beats virality. Every. Single. Time.\n\nThe accounts growing fastest post 3-4x per week with a clear content pillar strategy.\n\nWhat pattern have you noticed in your own content performance?',
    character_count: 536,
    hashtags: ['#DataDriven', '#ContentMarketing', '#LinkedInTips', '#MarketingStrategy'],
    hook_used: 'Research-backed authority opener',
    cta_used: 'Direct question to drive comments'
  },
  {
    variation_number: 3,
    variation_label: 'Contrarian Take',
    post_content: 'Unpopular opinion: Most LinkedIn content advice is actively harming your brand.\n\nHere is why:\n\nThe "LinkedIn playbook" tells you to:\n- Use engagement bait hooks\n- Follow trending formats\n- Post at "optimal" times\n\nBut this creates a sea of sameness.\n\nThe brands winning on LinkedIn in 2025 are doing the opposite:\n\nThey are building editorial identities. Distinctive voices that cut through algorithmic noise.\n\nYour content strategy should not be about gaming the algorithm. It should be about building recognition.\n\nWhen someone sees your post without reading your name and knows it is you -- that is when you have won.',
    character_count: 562,
    hashtags: ['#BrandStrategy', '#ContentCreation', '#ThoughtLeadership', '#AuthenticMarketing'],
    hook_used: 'Contrarian/provocative statement',
    cta_used: 'Aspirational vision to inspire action'
  }
]

const SAMPLE_STRATEGY: StrategySummary = {
  messaging_angles: [
    { angle: 'Storytelling Angle', rationale: 'Personal narratives build trust and relatability with the target audience of marketing professionals.' },
    { angle: 'Data-Driven Insight', rationale: 'Concrete statistics position the brand as an authoritative voice in content strategy.' },
    { angle: 'Contrarian Take', rationale: 'Challenging conventional wisdom sparks debate and drives higher comment engagement.' }
  ],
  tone_directives: 'Confident yet conversational. Use short, punchy sentences balanced with deeper analytical observations. Avoid jargon; prefer plain language that conveys expertise without pretension.',
  content_structure: 'Hook (1-2 lines) > Context/Story (2-3 lines) > Core Insight with bullet points > Resolution/CTA. Keep paragraphs to 1-2 lines for mobile readability.'
}

const SAMPLE_QUALITY_NOTES = 'All three variations maintain consistent brand voice while exploring distinct messaging angles. Character counts are optimized for LinkedIn feed display. Hashtag selections balance discoverability with relevance.'

// --- Markdown Renderer ---
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Post Card Component ---
function PostCard({ post, index }: { post: Post; index: number }) {
  const [copied, setCopied] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState(post?.post_content ?? '')

  const handleCopy = useCallback(async () => {
    const textToCopy = editing ? editContent : (post?.post_content ?? '')
    const fullText = textToCopy + '\n\n' + (Array.isArray(post?.hashtags) ? post.hashtags.join(' ') : '')
    const success = await copyToClipboard(fullText)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [editing, editContent, post])

  const hashtags = Array.isArray(post?.hashtags) ? post.hashtags : []
  const variationLabel = post?.variation_label ?? `Variation ${post?.variation_number ?? index + 1}`
  const charCount = post?.character_count ?? (post?.post_content?.length ?? 0)

  return (
    <Card className="border bg-card">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-mono text-xs tracking-tight">
              {`V${post?.variation_number ?? index + 1}`}
            </Badge>
            <span className="text-sm font-medium tracking-tight">{variationLabel}</span>
          </div>
          <div className="flex items-center gap-1">
            <Badge variant="outline" className="text-xs font-mono">
              {charCount} chars
            </Badge>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setEditing(!editing)} title={editing ? 'Done editing' : 'Edit post'}>
              {editing ? <FiCheck className="h-3.5 w-3.5" /> : <FiEdit3 className="h-3.5 w-3.5" />}
            </Button>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleCopy} title="Copy to clipboard">
              {copied ? <FiCheck className="h-3.5 w-3.5 text-green-600" /> : <FiCopy className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
        {copied && <span className="text-xs text-green-600 font-medium">Copied!</span>}
      </CardHeader>
      <CardContent className="space-y-4">
        {editing ? (
          <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} className="min-h-[200px] font-sans text-sm leading-relaxed tracking-tight resize-y" />
        ) : (
          <div className="whitespace-pre-wrap text-sm leading-relaxed tracking-tight font-sans bg-muted/30 p-4 border">
            {post?.post_content ?? ''}
          </div>
        )}

        {hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <FiHash className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
            {hashtags.map((tag, i) => (
              <Badge key={i} variant="outline" className="text-xs font-normal">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {post?.hook_used && (
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Hook</span>
              <p className="text-xs tracking-tight">{post.hook_used}</p>
            </div>
          )}
          {post?.cta_used && (
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">CTA</span>
              <p className="text-xs tracking-tight">{post.cta_used}</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// --- Strategy Summary Component ---
function StrategySummarySection({ strategy, qualityNotes }: { strategy: StrategySummary | null; qualityNotes: string }) {
  const [expanded, setExpanded] = useState(false)

  if (!strategy) return null

  const angles = Array.isArray(strategy?.messaging_angles) ? strategy.messaging_angles : []

  return (
    <Card className="border bg-card">
      <CardHeader className="cursor-pointer pb-3" onClick={() => setExpanded(!expanded)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiBookOpen className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-sm font-semibold tracking-tight">Strategy Summary</CardTitle>
          </div>
          {expanded ? <FiChevronUp className="h-4 w-4 text-muted-foreground" /> : <FiChevronDown className="h-4 w-4 text-muted-foreground" />}
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="space-y-5 pt-0">
          {angles.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Messaging Angles</h4>
              {angles.map((a, i) => (
                <div key={i} className="space-y-1 pl-3 border-l-2 border-muted">
                  <p className="text-sm font-medium tracking-tight">{a?.angle ?? ''}</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{a?.rationale ?? ''}</p>
                </div>
              ))}
            </div>
          )}

          {strategy?.tone_directives && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Tone Directives</h4>
              <p className="text-sm leading-relaxed tracking-tight">{strategy.tone_directives}</p>
            </div>
          )}

          {strategy?.content_structure && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Content Structure</h4>
              <p className="text-sm leading-relaxed tracking-tight">{strategy.content_structure}</p>
            </div>
          )}

          {qualityNotes && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Quality Notes</h4>
              <p className="text-sm leading-relaxed tracking-tight text-muted-foreground">{qualityNotes}</p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}

// --- Loading Skeleton ---
function OutputSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-6">
        <FiRefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />
        <span className="text-sm text-muted-foreground font-medium tracking-tight">Crafting your content...</span>
      </div>
      {[1, 2, 3].map((n) => (
        <Card key={n} className="border bg-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-12" />
              <Skeleton className="h-4 w-36" />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-32 w-full" />
            <div className="flex gap-2">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// --- Empty State ---
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center px-8">
      <div className="w-16 h-16 border-2 border-muted flex items-center justify-center mb-6">
        <FiPenTool className="h-7 w-7 text-muted-foreground" />
      </div>
      <h3 className="font-serif text-xl font-bold tracking-tight mb-2">Your content canvas awaits</h3>
      <p className="text-sm text-muted-foreground leading-relaxed max-w-sm">
        Fill in your campaign brief on the left and click Generate to create polished, strategy-driven social media content.
      </p>
    </div>
  )
}

// --- Error Display ---
function ErrorDisplay({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="border border-destructive/30 bg-card">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <FiAlertCircle className="h-8 w-8 text-destructive mb-3" />
        <h4 className="font-semibold text-sm tracking-tight mb-1">Generation Failed</h4>
        <p className="text-xs text-muted-foreground mb-4 max-w-sm">{message}</p>
        <Button variant="outline" size="sm" onClick={onRetry} className="gap-1.5">
          <FiRefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      </CardContent>
    </Card>
  )
}

// --- History Session Card ---
function HistorySessionCard({ session, onDelete }: { session: HistorySession; onDelete: (id: string) => void }) {
  const posts = Array.isArray(session?.posts) ? session.posts : []

  return (
    <AccordionItem value={session.id} className="border bg-card px-0">
      <AccordionTrigger className="px-5 py-4 hover:no-underline">
        <div className="flex items-center justify-between w-full pr-2">
          <div className="flex items-center gap-3 text-left">
            <FiFileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <div>
              <p className="text-sm font-medium tracking-tight line-clamp-1">{session?.topic ?? 'Untitled'}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{session?.timestamp ? new Date(session.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Badge variant="secondary" className="text-xs">{session?.campaignGoal ?? ''}</Badge>
            <Badge variant="outline" className="text-xs font-mono">{posts.length} posts</Badge>
          </div>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-5 pb-4">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground uppercase tracking-wider font-medium">Audience</span>
              <p className="mt-0.5 tracking-tight">{session?.targetAudience ?? 'N/A'}</p>
            </div>
            <div>
              <span className="text-muted-foreground uppercase tracking-wider font-medium">Brand Voice</span>
              <p className="mt-0.5 tracking-tight line-clamp-2">{session?.brandGuidelines ?? 'N/A'}</p>
            </div>
          </div>
          <Separator />
          {posts.map((post, idx) => (
            <PostCard key={idx} post={post} index={idx} />
          ))}
          {session?.strategySummary && (
            <StrategySummarySection strategy={session.strategySummary} qualityNotes={session?.qualityNotes ?? ''} />
          )}
          <div className="flex justify-end pt-2">
            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive gap-1.5 text-xs" onClick={(e) => { e.stopPropagation(); onDelete(session.id); }}>
              <FiTrash2 className="h-3 w-3" />
              Delete
            </Button>
          </div>
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

// --- Agent Status ---
function AgentStatus({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Content Coordinator', role: 'Manager -- orchestrates strategy and writing' },
    { id: STRATEGY_AGENT_ID, name: 'Strategy Analyst', role: 'Sub-agent -- analyzes audience and messaging' },
    { id: CONTENT_WRITER_AGENT_ID, name: 'Content Writer', role: 'Sub-agent -- crafts post variations' },
  ]

  return (
    <div className="space-y-2">
      <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Agent Pipeline</h4>
      {agents.map((agent) => (
        <div key={agent.id} className="flex items-center gap-2 py-1">
          <div className={`w-1.5 h-1.5 flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : activeAgentId ? 'bg-muted-foreground/30' : 'bg-muted-foreground/30'}`} />
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-tight truncate">{agent.name}</p>
            <p className="text-[10px] text-muted-foreground truncate">{agent.role}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

// --- Main Page ---
export default function Page() {
  // Navigation
  const [activeView, setActiveView] = useState<'studio' | 'history'>('studio')

  // Form state
  const [formData, setFormData] = useState<FormData>({
    topic: '',
    campaignGoal: '',
    targetAudience: '',
    brandGuidelines: '',
    variations: 3,
    keyPoints: '',
  })

  // Output state
  const [posts, setPosts] = useState<Post[]>([])
  const [strategySummary, setStrategySummary] = useState<StrategySummary | null>(null)
  const [qualityNotes, setQualityNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hasGenerated, setHasGenerated] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // History state
  const [history, setHistory] = useState<HistorySession[]>([])
  const [historySearch, setHistorySearch] = useState('')
  const [historyGoalFilter, setHistoryGoalFilter] = useState('all')

  // Sample data toggle
  const [showSample, setShowSample] = useState(false)

  // Session
  const sessionIdRef = useRef('')

  // Initialize session and load history
  useEffect(() => {
    sessionIdRef.current = `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setHistory(parsed)
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save history to localStorage
  const saveHistory = useCallback((updated: HistorySession[]) => {
    setHistory(updated)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch {
      // ignore storage errors
    }
  }, [])

  // Apply sample data
  useEffect(() => {
    if (showSample) {
      setFormData({
        topic: 'Content marketing strategy for B2B SaaS companies',
        campaignGoal: 'Thought Leadership',
        targetAudience: 'Marketing directors, CMOs, and content strategists at B2B SaaS companies with 50-500 employees',
        brandGuidelines: 'Professional yet approachable. Data-informed but not dry. Use conversational tone with strategic depth. Avoid corporate jargon.',
        variations: 3,
        keyPoints: 'Focus on LinkedIn engagement metrics, storytelling frameworks, and content consistency',
      })
      setPosts(SAMPLE_POSTS)
      setStrategySummary(SAMPLE_STRATEGY)
      setQualityNotes(SAMPLE_QUALITY_NOTES)
      setHasGenerated(true)
      setError(null)
    } else {
      setFormData({
        topic: '',
        campaignGoal: '',
        targetAudience: '',
        brandGuidelines: '',
        variations: 3,
        keyPoints: '',
      })
      setPosts([])
      setStrategySummary(null)
      setQualityNotes('')
      setHasGenerated(false)
      setError(null)
    }
  }, [showSample])

  // Generate content
  const handleGenerate = useCallback(async () => {
    if (!formData.topic.trim() || !formData.campaignGoal) return

    setLoading(true)
    setError(null)
    setPosts([])
    setStrategySummary(null)
    setQualityNotes('')
    setHasGenerated(false)
    setActiveAgentId(MANAGER_AGENT_ID)

    const message = `Campaign Brief:
Topic: ${formData.topic}
Campaign Goal: ${formData.campaignGoal}
Target Audience: ${formData.targetAudience || 'General professional audience'}
Brand Voice/Tone Guidelines: ${formData.brandGuidelines || 'Professional and engaging'}
Number of Variations: ${formData.variations}
${formData.keyPoints ? `Key Points to Include: ${formData.keyPoints}` : ''}

Please analyze this brief and generate ${formData.variations} polished LinkedIn post variation(s).`

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID, { session_id: sessionIdRef.current })

      if (result.success && result?.response?.status === 'success') {
        const data = result.response.result

        const parsedPosts: Post[] = Array.isArray(data?.posts) ? data.posts.map((p: any, idx: number) => ({
          variation_number: p?.variation_number ?? idx + 1,
          variation_label: p?.variation_label ?? `Variation ${idx + 1}`,
          post_content: p?.post_content ?? '',
          character_count: p?.character_count ?? (p?.post_content?.length ?? 0),
          hashtags: Array.isArray(p?.hashtags) ? p.hashtags : [],
          hook_used: p?.hook_used ?? '',
          cta_used: p?.cta_used ?? '',
        })) : []

        const parsedStrategy: StrategySummary | null = data?.strategy_summary ? {
          messaging_angles: Array.isArray(data.strategy_summary.messaging_angles) ? data.strategy_summary.messaging_angles : [],
          tone_directives: data.strategy_summary?.tone_directives ?? '',
          content_structure: data.strategy_summary?.content_structure ?? '',
        } : null

        const parsedQualityNotes = data?.quality_notes ?? ''

        setPosts(parsedPosts)
        setStrategySummary(parsedStrategy)
        setQualityNotes(parsedQualityNotes)
        setHasGenerated(true)

        // Save to history
        if (parsedPosts.length > 0) {
          const session: HistorySession = {
            id: `hs_${Date.now()}`,
            timestamp: new Date().toISOString(),
            topic: formData.topic,
            campaignGoal: formData.campaignGoal,
            targetAudience: formData.targetAudience,
            brandGuidelines: formData.brandGuidelines,
            variations: formData.variations,
            posts: parsedPosts,
            strategySummary: parsedStrategy,
            qualityNotes: parsedQualityNotes,
          }
          saveHistory([session, ...history])
        }
      } else {
        setError(result?.error ?? result?.response?.message ?? 'An unknown error occurred. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }, [formData, history, saveHistory])

  // Delete history session
  const handleDeleteSession = useCallback((id: string) => {
    const updated = history.filter((s) => s.id !== id)
    saveHistory(updated)
  }, [history, saveHistory])

  // Filter history
  const filteredHistory = history.filter((s) => {
    const matchesSearch = !historySearch.trim() || (s?.topic ?? '').toLowerCase().includes(historySearch.toLowerCase())
    const matchesGoal = historyGoalFilter === 'all' || s?.campaignGoal === historyGoalFilter
    return matchesSearch && matchesGoal
  })

  const campaignGoals = ['Awareness', 'Lead Generation', 'Thought Leadership', 'Product Launch', 'Event Promotion']

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Left Sidebar */}
        <aside className="w-60 flex-shrink-0 border-r bg-card flex flex-col h-screen sticky top-0">
          <div className="p-5 pb-4">
            <h1 className="font-serif text-xl font-bold tracking-tight">SocialCraft</h1>
            <p className="text-[11px] text-muted-foreground tracking-wider uppercase mt-0.5">Content Engine</p>
          </div>
          <Separator />
          <nav className="flex-1 p-3 space-y-1">
            <button onClick={() => setActiveView('studio')} className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm tracking-tight transition-colors text-left ${activeView === 'studio' ? 'bg-primary text-primary-foreground font-medium' : 'text-foreground hover:bg-muted'}`}>
              <FiPenTool className="h-4 w-4 flex-shrink-0" />
              Content Studio
            </button>
            <button onClick={() => setActiveView('history')} className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm tracking-tight transition-colors text-left ${activeView === 'history' ? 'bg-primary text-primary-foreground font-medium' : 'text-foreground hover:bg-muted'}`}>
              <FiClock className="h-4 w-4 flex-shrink-0" />
              Content History
              {history.length > 0 && (
                <Badge variant="secondary" className="ml-auto text-[10px] h-5 px-1.5 font-mono">{history.length}</Badge>
              )}
            </button>
          </nav>
          <div className="p-4 border-t">
            <AgentStatus activeAgentId={activeAgentId} />
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-h-screen overflow-hidden">
          {/* Top Bar */}
          <header className="h-14 border-b flex items-center justify-between px-6 bg-card">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold tracking-tight">
                {activeView === 'studio' ? 'Content Studio' : 'Content History'}
              </h2>
              {activeView === 'studio' && loading && (
                <Badge variant="outline" className="text-[10px] font-mono gap-1">
                  <FiActivity className="h-3 w-3 animate-pulse" />
                  Generating
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer select-none">Sample Data</Label>
              <button id="sample-toggle" role="switch" aria-checked={showSample} onClick={() => setShowSample(!showSample)} className={`relative inline-flex h-5 w-9 items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${showSample ? 'bg-primary' : 'bg-muted'}`}>
                <span className={`inline-block h-3.5 w-3.5 bg-white transition-transform ${showSample ? 'translate-x-[18px]' : 'translate-x-[3px]'}`} />
              </button>
            </div>
          </header>

          {activeView === 'studio' ? (
            <div className="flex h-[calc(100vh-3.5rem)]">
              {/* Left Panel: Form */}
              <div className="w-[40%] border-r flex flex-col">
                <ScrollArea className="flex-1">
                  <div className="p-6 space-y-5">
                    <div>
                      <h3 className="font-serif text-lg font-bold tracking-tight mb-1">Campaign Brief</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">Define your content strategy. The AI will analyze your brief and produce polished post variations.</p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="topic" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Topic / Subject *</Label>
                      <Input id="topic" placeholder="e.g. AI-powered customer service transformation" value={formData.topic} onChange={(e) => setFormData(prev => ({ ...prev, topic: e.target.value }))} className="text-sm tracking-tight" />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="campaignGoal" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Campaign Goal *</Label>
                      <Select value={formData.campaignGoal} onValueChange={(val) => setFormData(prev => ({ ...prev, campaignGoal: val }))}>
                        <SelectTrigger id="campaignGoal" className="text-sm tracking-tight">
                          <SelectValue placeholder="Select a goal" />
                        </SelectTrigger>
                        <SelectContent>
                          {campaignGoals.map((goal) => (
                            <SelectItem key={goal} value={goal} className="text-sm">{goal}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="targetAudience" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Target Audience</Label>
                      <Textarea id="targetAudience" placeholder="Describe your ideal reader: role, industry, pain points..." value={formData.targetAudience} onChange={(e) => setFormData(prev => ({ ...prev, targetAudience: e.target.value }))} rows={3} className="text-sm tracking-tight resize-none" />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="brandGuidelines" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Brand Voice / Tone Guidelines</Label>
                      <Textarea id="brandGuidelines" placeholder="e.g. Professional yet conversational. Data-driven. Avoid jargon." value={formData.brandGuidelines} onChange={(e) => setFormData(prev => ({ ...prev, brandGuidelines: e.target.value }))} rows={3} className="text-sm tracking-tight resize-none" />
                      <p className="text-[11px] text-muted-foreground">Describe the desired voice, tone, and any language preferences or restrictions.</p>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Number of Variations</Label>
                      <div className="flex gap-2">
                        {[1, 2, 3].map((n) => (
                          <button key={n} onClick={() => setFormData(prev => ({ ...prev, variations: n }))} className={`flex-1 py-2 text-sm font-medium tracking-tight border transition-colors ${formData.variations === n ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border hover:bg-muted'}`}>
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="keyPoints" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Key Points (Optional)</Label>
                      <Textarea id="keyPoints" placeholder="Specific points, stats, or themes to weave into the content..." value={formData.keyPoints} onChange={(e) => setFormData(prev => ({ ...prev, keyPoints: e.target.value }))} rows={3} className="text-sm tracking-tight resize-none" />
                    </div>

                    <Button onClick={handleGenerate} disabled={loading || !formData.topic.trim() || !formData.campaignGoal} className="w-full h-11 text-sm font-medium tracking-tight gap-2">
                      {loading ? (
                        <>
                          <FiRefreshCw className="h-4 w-4 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <FiZap className="h-4 w-4" />
                          Generate Content
                        </>
                      )}
                    </Button>
                  </div>
                </ScrollArea>
              </div>

              {/* Right Panel: Output */}
              <div className="w-[60%] flex flex-col">
                <ScrollArea className="flex-1">
                  <div className="p-6">
                    {loading ? (
                      <OutputSkeleton />
                    ) : error ? (
                      <ErrorDisplay message={error} onRetry={handleGenerate} />
                    ) : hasGenerated && posts.length > 0 ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <h3 className="font-serif text-lg font-bold tracking-tight">Generated Content</h3>
                            <p className="text-xs text-muted-foreground mt-0.5">{posts.length} variation{posts.length !== 1 ? 's' : ''} created</p>
                          </div>
                          <Button variant="outline" size="sm" onClick={handleGenerate} disabled={loading} className="gap-1.5 text-xs">
                            <FiRefreshCw className="h-3 w-3" />
                            Regenerate
                          </Button>
                        </div>

                        {posts.map((post, idx) => (
                          <PostCard key={idx} post={post} index={idx} />
                        ))}

                        <StrategySummarySection strategy={strategySummary} qualityNotes={qualityNotes} />
                      </div>
                    ) : hasGenerated && posts.length === 0 ? (
                      <Card className="border bg-card">
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                          <FiAlertCircle className="h-8 w-8 text-muted-foreground mb-3" />
                          <h4 className="font-semibold text-sm tracking-tight mb-1">No posts generated</h4>
                          <p className="text-xs text-muted-foreground mb-4">The agent returned an empty result. Try adjusting your brief and generating again.</p>
                          <Button variant="outline" size="sm" onClick={handleGenerate} className="gap-1.5">
                            <FiRefreshCw className="h-3.5 w-3.5" />
                            Try Again
                          </Button>
                        </CardContent>
                      </Card>
                    ) : (
                      <EmptyState />
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          ) : (
            /* History View */
            <ScrollArea className="h-[calc(100vh-3.5rem)]">
              <div className="p-6 max-w-4xl mx-auto">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="font-serif text-lg font-bold tracking-tight">Content History</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{history.length} session{history.length !== 1 ? 's' : ''} stored locally</p>
                  </div>
                </div>

                {history.length > 0 ? (
                  <>
                    <div className="flex gap-3 mb-5">
                      <div className="relative flex-1">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input placeholder="Search by topic..." value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} className="pl-9 text-sm tracking-tight h-9" />
                      </div>
                      <Select value={historyGoalFilter} onValueChange={setHistoryGoalFilter}>
                        <SelectTrigger className="w-44 text-sm tracking-tight h-9">
                          <SelectValue placeholder="All goals" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all" className="text-sm">All Goals</SelectItem>
                          {campaignGoals.map((goal) => (
                            <SelectItem key={goal} value={goal} className="text-sm">{goal}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {filteredHistory.length > 0 ? (
                      <Accordion type="single" collapsible className="space-y-2">
                        {filteredHistory.map((session) => (
                          <HistorySessionCard key={session.id} session={session} onDelete={handleDeleteSession} />
                        ))}
                      </Accordion>
                    ) : (
                      <Card className="border bg-card">
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                          <FiSearch className="h-6 w-6 text-muted-foreground mb-3" />
                          <p className="text-sm text-muted-foreground tracking-tight">No sessions match your filters.</p>
                        </CardContent>
                      </Card>
                    )}
                  </>
                ) : (
                  <Card className="border bg-card">
                    <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                      <div className="w-14 h-14 border-2 border-muted flex items-center justify-center mb-5">
                        <FiClock className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <h4 className="font-serif text-base font-bold tracking-tight mb-1.5">No content generated yet</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed max-w-sm mb-4">
                        Head to Content Studio to create your first campaign. Your generation history will appear here.
                      </p>
                      <Button variant="outline" size="sm" onClick={() => setActiveView('studio')} className="gap-1.5 text-xs">
                        <FiChevronRight className="h-3 w-3" />
                        Go to Content Studio
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            </ScrollArea>
          )}
        </main>
      </div>
    </ErrorBoundary>
  )
}
