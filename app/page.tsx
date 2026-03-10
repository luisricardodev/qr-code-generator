"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { QRCodeSVG } from "qrcode.react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Download, Moon, Sun, RefreshCw, X, Copy } from "lucide-react"
import { motion } from "framer-motion"
import { Textarea } from "@/components/ui/textarea"

// Função para calcular o CRC16 CCITT - versão mais robusta
function crc16CCITT(str: string): string {
  // Implementação do algoritmo CRC16-CCITT (0xFFFF)
  let crc = 0xffff

  for (let pos = 0; pos < str.length; pos++) {
    crc ^= str.charCodeAt(pos) << 8

    for (let i = 0; i < 8; i++) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff
      } else {
        crc = (crc << 1) & 0xffff
      }
    }
  }

  // Garante que o resultado tenha 4 dígitos hexadecimais
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, "0")
}

// Função para formatar o valor do PIX
function formatPixValue(value: string): string {
  if (!value || value.trim() === "") return ""

  // Remove todos os caracteres não numéricos, exceto ponto e vírgula
  let numericValue = value.replace(/[^\d.,]/g, "")

  // Substitui vírgula por ponto
  numericValue = numericValue.replace(",", ".")

  // Converte para número e verifica se é válido
  const floatValue = Number.parseFloat(numericValue)

  if (isNaN(floatValue) || floatValue <= 0) return ""

  // Formata com 2 casas decimais
  return floatValue.toFixed(2)
}

// Função para limpar e normalizar texto
function cleanText(text: string): string {
  if (!text) return ""

  // Remove caracteres especiais e espaços extras
  return text
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove acentos
    .replace(/[^\w.-]/g, "") // Remove caracteres especiais, mantém letras, números, pontos e hífens
    .replace(/\s+/g, "") // Remove todos os espaços
}

// Função para gerar a string do PIX
function generatePixString(pixData: PixData): string {
  const { nome, chavePix, valor, cidade, descricao, tipoChave } = pixData

  // Limpa e normaliza os textos - remove TODOS os espaços e caracteres especiais
  const cleanedNome = cleanText(nome).substring(0, 25)
  const cleanedCidade = cleanText(cidade).substring(0, 15)
  const cleanedDescricao = cleanText(descricao).substring(0, 25)

  // Formata o valor para ter 2 casas decimais
  const formattedValue = formatPixValue(valor)

  // Constrói a string do PIX
  let pixString = ""

  // Payload Format Indicator
  pixString += "000201" // ID: 00, Tamanho: 02, Valor: 01

  // Point of Initiation Method
  pixString += "010211" // ID: 01, Tamanho: 02, Valor: 11 (QR estático)

  // Merchant Account Information - PIX
  let pixInfo = "0014BR.GOV.BCB.PIX"

  // Adiciona a chave PIX de acordo com o tipo
  if (chavePix) {
    let keyValue = chavePix.trim()

    // Formata a chave de acordo com o tipo
    if (tipoChave === "telefone") {
      // Remove caracteres não numéricos
      keyValue = keyValue.replace(/\D/g, "")

      // Adiciona o código do país se não existir
      if (!keyValue.startsWith("55")) {
        keyValue = `+55${keyValue}`
      } else {
        keyValue = `+${keyValue}`
      }
    } else if (tipoChave === "cpf") {
      // Remove caracteres não numéricos para CPF
      keyValue = keyValue.replace(/\D/g, "")
    } else if (tipoChave === "cnpj") {
      // Remove caracteres não numéricos para CNPJ
      keyValue = keyValue.replace(/\D/g, "")
    }

    pixInfo += `01${keyValue.length.toString().padStart(2, "0")}${keyValue}`
  }

  // Adiciona a descrição se existir
  if (cleanedDescricao) {
    pixInfo += `02${cleanedDescricao.length.toString().padStart(2, "0")}${cleanedDescricao}`
  }

  // Adiciona o merchant account info ao pixString
  pixString += `26${pixInfo.length.toString().padStart(2, "0")}${pixInfo}`

  // Merchant Category Code
  pixString += "52040000" // ID: 52, Tamanho: 04, Valor: 0000 (não especificado)

  // Transaction Currency
  pixString += "5303986" // ID: 53, Tamanho: 03, Valor: 986 (BRL)

  // Transaction Amount (opcional)
  if (formattedValue) {
    pixString += `54${formattedValue.length.toString().padStart(2, "0")}${formattedValue}`
  }

  // Country Code
  pixString += "5802BR" // ID: 58, Tamanho: 02, Valor: BR

  // Merchant Name
  if (cleanedNome) {
    pixString += `59${cleanedNome.length.toString().padStart(2, "0")}${cleanedNome}`
  }

  // Merchant City
  if (cleanedCidade) {
    pixString += `60${cleanedCidade.length.toString().padStart(2, "0")}${cleanedCidade}`
  }

  // Additional Data Field Template
  pixString += "6207" // ID: 62, Tamanho: 07
  pixString += "0503***" // Reference Label: ID: 05, Tamanho: 03, Valor: ***

  // Adiciona o CRC no final
  pixString += "6304"
  const crc = crc16CCITT(pixString)
  pixString += crc

  return pixString
}

function escapeWifiValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/([;,:"])/g, "\\$1")
}

function generateWifiString(wifiData: WifiData): string {
  const ssid = escapeWifiValue(wifiData.ssid.trim())
  if (!ssid) {
    throw new Error("SSID is required")
  }

  const security = wifiData.security
  let wifiString = `WIFI:T:${security};S:${ssid};`

  if (security !== "nopass") {
    const password = escapeWifiValue(wifiData.password)
    if (!password) {
      throw new Error("Password is required for secured networks")
    }
    wifiString += `P:${password};`
  }

  if (wifiData.hidden) {
    wifiString += "H:true;"
  }

  wifiString += ";"
  return wifiString
}

// Interface para os dados do PIX
interface PixData {
  nome: string
  chavePix: string
  tipoChave: string
  valor: string
  cidade: string
  descricao: string
}

interface WifiData {
  ssid: string
  password: string
  security: string
  hidden: boolean
}

export default function QRCodeGenerator() {
  // Estado para o modo escuro
  const [isDarkMode, setIsDarkMode] = useState(false)

  // Estados para o QR code normal
  const [url, setUrl] = useState("")
  const [qrCode, setQRCode] = useState("")

  // Estados para o QR code PIX
  const [pixData, setPixData] = useState<PixData>({
    nome: "",
    chavePix: "",
    tipoChave: "email",
    valor: "",
    cidade: "",
    descricao: "",
  })
  const [pixQRCode, setPixQRCode] = useState("")
  const [pixCopied, setPixCopied] = useState(false)
  const [pixError, setPixError] = useState("")
  const [wifiData, setWifiData] = useState<WifiData>({
    ssid: "",
    password: "",
    security: "WPA",
    hidden: false,
  })
  const [wifiQRCode, setWifiQRCode] = useState("")
  const [wifiError, setWifiError] = useState("")

  // Estados para estilização e configuração
  const [color, setColor] = useState("#000000")
  const [backgroundColor, setBackgroundColor] = useState("#ffffff")
  const [size, setSize] = useState(200)
  const [errorCorrection, setErrorCorrection] = useState("M")
  const [livePreview, setLivePreview] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [logoImage, setLogoImage] = useState<string | null>(null)
  const [logoSize, setLogoSize] = useState(50)
  const [logoEnabled, setLogoEnabled] = useState(false)
  const [activeTab, setActiveTab] = useState("basic")

  // Refs
  const qrCodeRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pixQrCodeRef = useRef<HTMLDivElement>(null)
  const wifiQrCodeRef = useRef<HTMLDivElement>(null)

  // Carrega a preferência de modo escuro
  useEffect(() => {
    // Verifica se estamos no navegador (client-side)
    if (typeof window !== "undefined") {
      // Tenta obter a preferência salva
      const savedMode = localStorage.getItem("darkMode")
      // Se existir uma preferência salva, aplica-a
      if (savedMode !== null) {
        setIsDarkMode(savedMode === "true")
      } else {
        // Se não houver preferência salva, verifica a preferência do sistema
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
        setIsDarkMode(prefersDark)
      }
    }
  }, [])

  // Atualiza o QR code em tempo real se a prévia em tempo real estiver ativada
  useEffect(() => {
    if (livePreview) {
      if (activeTab === "pix") {
        if (pixData.chavePix && pixData.nome) {
          try {
            const pixString = generatePixString(pixData)
            setPixQRCode(pixString)
            setPixError("")
          } catch (error) {
            setPixError("Erro ao gerar QR code PIX. Verifique os dados informados.")
            console.error(error)
          }
        }
      } else if (activeTab === "wifi") {
        if (wifiData.ssid && (wifiData.security === "nopass" || wifiData.password)) {
          try {
            const wifiString = generateWifiString(wifiData)
            setWifiQRCode(wifiString)
            setWifiError("")
          } catch (error) {
            setWifiError("Erro ao gerar QR code Wi-Fi. Verifique os dados informados.")
            console.error(error)
          }
        }
      } else if (url) {
        setQRCode(url)
      }
    }
  }, [
    url,
    color,
    backgroundColor,
    size,
    errorCorrection,
    livePreview,
    logoImage,
    logoSize,
    logoEnabled,
    pixData,
    wifiData,
    activeTab,
  ])

  // Aplica o modo escuro
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark")
    } else {
      document.documentElement.classList.remove("dark")
    }

    // Salva a preferência no localStorage
    if (typeof window !== "undefined") {
      localStorage.setItem("darkMode", isDarkMode.toString())
    }
  }, [isDarkMode])

  // Gera o QR code normal
  const generateQRCode = (e: React.FormEvent) => {
    e.preventDefault()
    setIsGenerating(true)

    // Simulate a small delay for visual feedback
    setTimeout(() => {
      setQRCode(url)
      setIsGenerating(false)
    }, 300)
  }

  // Gera o QR code PIX
  const generatePixQRCode = (e: React.FormEvent) => {
    e.preventDefault()
    setIsGenerating(true)
    setPixError("")

    // Simulate a small delay for visual feedback
    setTimeout(() => {
      try {
        const pixString = generatePixString(pixData)
        setPixQRCode(pixString)
      } catch (error) {
        setPixError("Erro ao gerar QR code PIX. Verifique os dados informados.")
        console.error(error)
      } finally {
        setIsGenerating(false)
      }
    }, 300)
  }

  const generateWifiQRCode = (e: React.FormEvent) => {
    e.preventDefault()
    setIsGenerating(true)
    setWifiError("")

    setTimeout(() => {
      try {
        const wifiString = generateWifiString(wifiData)
        setWifiQRCode(wifiString)
      } catch (error) {
        setWifiError("Erro ao gerar QR code Wi-Fi. Verifique os dados informados.")
        console.error(error)
      } finally {
        setIsGenerating(false)
      }
    }, 300)
  }

  // Manipula o upload de logo
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        if (event.target?.result) {
          setLogoImage(event.target.result as string)
          setLogoEnabled(true)
        }
      }
      reader.readAsDataURL(file)
    }
  }

  // Remove o logo
  const removeLogo = () => {
    setLogoImage(null)
    setLogoEnabled(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  // Copia a string PIX para a área de transferência
  const copyPixString = () => {
    if (pixQRCode) {
      navigator.clipboard.writeText(pixQRCode)
      setPixCopied(true)
      setTimeout(() => setPixCopied(false), 2000)
    }
  }

  // Atualiza os dados do PIX
  const handlePixDataChange = (field: keyof PixData, value: string) => {
    setPixData((prev) => ({ ...prev, [field]: value }))
  }

  const handleWifiDataChange = <K extends keyof WifiData>(field: K, value: WifiData[K]) => {
    setWifiData((prev) => ({ ...prev, [field]: value }))
  }

  // Faz o download do QR code
  const downloadQRCode = () => {
    const ref = activeTab === "pix" ? pixQrCodeRef : activeTab === "wifi" ? wifiQrCodeRef : qrCodeRef
    if (!ref.current) return

    const svgElement = ref.current.querySelector("svg")
    if (!svgElement) return

    // Create a canvas element
    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Set canvas dimensions
    canvas.width = size
    canvas.height = size

    // Create an image from the SVG
    const img = new Image()
    img.crossOrigin = "anonymous"

    // Convert SVG to data URL
    const svgData = new XMLSerializer().serializeToString(svgElement)
    const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" })
    const svgUrl = URL.createObjectURL(svgBlob)

    img.onload = () => {
      // Draw the image on the canvas
      ctx.drawImage(img, 0, 0)

      // Convert canvas to data URL and trigger download
      const pngUrl = canvas.toDataURL("image/png")

      // Create download link
      const downloadLink = document.createElement("a")
      downloadLink.href = pngUrl
      downloadLink.download =
        activeTab === "pix" ? "pix-qrcode.png" : activeTab === "wifi" ? "wifi-qrcode.png" : "qrcode.png"
      document.body.appendChild(downloadLink)
      downloadLink.click()
      document.body.removeChild(downloadLink)

      // Clean up
      URL.revokeObjectURL(svgUrl)
    }

    img.src = svgUrl
  }

  // Calculate logo size as percentage of QR code size
  const logoSizePercentage = Math.min(30, Math.max(5, Math.round((logoSize / size) * 100)))

  // Prepare image settings for QRCodeSVG
  const imageSettings =
    logoEnabled && logoImage
      ? {
          src: logoImage,
          height: logoSize,
          width: logoSize,
          excavate: true,
        }
      : undefined

  return (
    <div
      className={`min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-4 transition-colors duration-300`}
    >
      <Card className="w-full max-w-3xl shadow-lg dark:bg-gray-800 transition-all duration-300">
        <CardHeader className="border-b dark:border-gray-700">
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                QR Code Generator
              </CardTitle>
              <CardDescription className="text-gray-500 dark:text-gray-400">
                Crie e personalize QR codes facilmente
              </CardDescription>
            </div>
            <div className="flex items-center space-x-2">
              <Sun className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              <Switch checked={isDarkMode} onCheckedChange={setIsDarkMode} aria-label="Toggle dark mode" />
              <Moon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <Tabs defaultValue="basic" className="w-full" onValueChange={setActiveTab} value={activeTab}>
            <TabsList className="grid grid-cols-5 mb-6">
              <TabsTrigger value="basic">Básico</TabsTrigger>
              <TabsTrigger value="wifi">Wi-Fi</TabsTrigger>
              <TabsTrigger value="pix">PIX</TabsTrigger>
              <TabsTrigger value="logo">Logo</TabsTrigger>
              <TabsTrigger value="advanced">Avançado</TabsTrigger>
            </TabsList>

            {/* Aba Básica */}
            <TabsContent value="basic" className="space-y-4">
              <form onSubmit={generateQRCode} className="space-y-4">
                <div>
                  <Label htmlFor="url" className="text-sm font-medium">
                    URL
                  </Label>
                  <Input
                    id="url"
                    type="url"
                    placeholder="Digite uma URL"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    required
                    className="w-full mt-1"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <Label htmlFor="livePreview" className="text-sm font-medium">
                    Prévia em tempo real
                  </Label>
                  <Switch id="livePreview" checked={livePreview} onCheckedChange={setLivePreview} />
                </div>
                <div className="flex space-x-2">
                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 transition-all duration-300"
                    disabled={isGenerating || (livePreview && url === qrCode)}
                  >
                    {isGenerating ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Gerar QR Code
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={downloadQRCode}
                    className="flex-shrink-0"
                    disabled={!qrCode}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Salvar
                  </Button>
                </div>
              </form>
            </TabsContent>

            {/* Aba Wi-Fi */}
            <TabsContent value="wifi" className="space-y-4">
              <form onSubmit={generateWifiQRCode} className="space-y-4">
                <div>
                  <Label htmlFor="wifiSsid" className="text-sm font-medium">
                    Nome da Rede (SSID)
                  </Label>
                  <Input
                    id="wifiSsid"
                    placeholder="Ex: MinhaRede"
                    value={wifiData.ssid}
                    onChange={(e) => handleWifiDataChange("ssid", e.target.value)}
                    required
                    className="w-full mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="wifiSecurity" className="text-sm font-medium">
                    Tipo de Segurança
                  </Label>
                  <Select value={wifiData.security} onValueChange={(value) => handleWifiDataChange("security", value)}>
                    <SelectTrigger id="wifiSecurity" className="mt-1">
                      <SelectValue placeholder="Selecione o tipo de segurança" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="WPA">WPA/WPA2</SelectItem>
                      <SelectItem value="WEP">WEP</SelectItem>
                      <SelectItem value="nopass">Sem senha</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {wifiData.security !== "nopass" && (
                  <div>
                    <Label htmlFor="wifiPassword" className="text-sm font-medium">
                      Senha
                    </Label>
                    <Input
                      id="wifiPassword"
                      type="text"
                      placeholder="Digite a senha da rede"
                      value={wifiData.password}
                      onChange={(e) => handleWifiDataChange("password", e.target.value)}
                      required
                      className="w-full mt-1"
                    />
                  </div>
                )}

                <div className="flex items-center space-x-2">
                  <Label htmlFor="wifiHidden" className="text-sm font-medium">
                    Rede oculta
                  </Label>
                  <Switch
                    id="wifiHidden"
                    checked={wifiData.hidden}
                    onCheckedChange={(checked) => handleWifiDataChange("hidden", checked)}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <Label htmlFor="wifiLivePreview" className="text-sm font-medium">
                    Prévia em tempo real
                  </Label>
                  <Switch id="wifiLivePreview" checked={livePreview} onCheckedChange={setLivePreview} />
                </div>

                {wifiError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-md text-sm">{wifiError}</div>
                )}

                <div className="flex space-x-2">
                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 transition-all duration-300"
                    disabled={
                      isGenerating ||
                      !wifiData.ssid ||
                      (wifiData.security !== "nopass" && !wifiData.password) ||
                      (livePreview && !!wifiQRCode)
                    }
                  >
                    {isGenerating ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Gerar QR Code Wi-Fi
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={downloadQRCode}
                    className="flex-shrink-0"
                    disabled={!wifiQRCode}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Salvar
                  </Button>
                </div>
              </form>
            </TabsContent>

            {/* Aba PIX */}
            <TabsContent value="pix" className="space-y-4">
              <form onSubmit={generatePixQRCode} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="pixNome" className="text-sm font-medium">
                      Nome do Recebedor
                    </Label>
                    <Input
                      id="pixNome"
                      placeholder="Nome completo"
                      value={pixData.nome}
                      onChange={(e) => handlePixDataChange("nome", e.target.value)}
                      required
                      className="w-full mt-1"
                      maxLength={25}
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Use apenas letras e números, sem espaços ou acentos
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="pixCidade" className="text-sm font-medium">
                      Cidade
                    </Label>
                    <Input
                      id="pixCidade"
                      placeholder="Sua cidade"
                      value={pixData.cidade}
                      onChange={(e) => handlePixDataChange("cidade", e.target.value)}
                      className="w-full mt-1"
                      maxLength={15}
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Use apenas letras e números, sem espaços ou acentos
                    </p>
                  </div>
                </div>

                <div>
                  <Label htmlFor="pixTipoChave" className="text-sm font-medium">
                    Tipo de Chave PIX
                  </Label>
                  <Select value={pixData.tipoChave} onValueChange={(value) => handlePixDataChange("tipoChave", value)}>
                    <SelectTrigger id="pixTipoChave" className="mt-1">
                      <SelectValue placeholder="Selecione o tipo de chave" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cpf">CPF</SelectItem>
                      <SelectItem value="cnpj">CNPJ</SelectItem>
                      <SelectItem value="email">E-mail</SelectItem>
                      <SelectItem value="telefone">Telefone</SelectItem>
                      <SelectItem value="aleatoria">Chave Aleatória</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="pixChave" className="text-sm font-medium">
                    Chave PIX
                  </Label>
                  <Input
                    id="pixChave"
                    placeholder={
                      pixData.tipoChave === "cpf"
                        ? "123.456.789-00"
                        : pixData.tipoChave === "cnpj"
                          ? "12.345.678/0001-90"
                          : pixData.tipoChave === "email"
                            ? "email@exemplo.com"
                            : pixData.tipoChave === "telefone"
                              ? "(11) 98765-4321"
                              : "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    }
                    value={pixData.chavePix}
                    onChange={(e) => handlePixDataChange("chavePix", e.target.value)}
                    required
                    className="w-full mt-1"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {pixData.tipoChave === "cpf"
                      ? "Digite apenas números ou com pontuação"
                      : pixData.tipoChave === "cnpj"
                        ? "Digite apenas números ou com pontuação"
                        : pixData.tipoChave === "telefone"
                          ? "Digite com ou sem DDD, com ou sem +55"
                          : ""}
                  </p>
                </div>

                <div>
                  <Label htmlFor="pixValor" className="text-sm font-medium">
                    Valor (R$) - Opcional
                  </Label>
                  <Input
                    id="pixValor"
                    placeholder="0,00"
                    value={pixData.valor}
                    onChange={(e) => {
                      // Permite apenas números, vírgula e ponto
                      const value = e.target.value.replace(/[^\d,.]/g, "")
                      handlePixDataChange("valor", value)
                    }}
                    className="w-full mt-1"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Exemplo: 10,50 ou 10.50 (deixe em branco para valor aberto)
                  </p>
                </div>

                <div>
                  <Label htmlFor="pixDescricao" className="text-sm font-medium">
                    Descrição - Opcional
                  </Label>
                  <Input
                    id="pixDescricao"
                    placeholder="Pagamento de..."
                    value={pixData.descricao}
                    onChange={(e) => handlePixDataChange("descricao", e.target.value)}
                    className="w-full mt-1"
                    maxLength={25}
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Use apenas letras e números, sem espaços ou acentos
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <Label htmlFor="pixLivePreview" className="text-sm font-medium">
                    Prévia em tempo real
                  </Label>
                  <Switch id="pixLivePreview" checked={livePreview} onCheckedChange={setLivePreview} />
                </div>

                {pixError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-md text-sm">{pixError}</div>
                )}

                <div className="flex space-x-2">
                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 transition-all duration-300"
                    disabled={isGenerating || !pixData.chavePix || !pixData.nome || (livePreview && pixQRCode)}
                  >
                    {isGenerating ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Gerar QR Code PIX
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={downloadQRCode}
                    className="flex-shrink-0"
                    disabled={!pixQRCode}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Salvar
                  </Button>
                </div>

                {pixQRCode && (
                  <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-md">
                    <div className="flex justify-between items-center mb-2">
                      <Label className="text-sm font-medium">Código PIX Copia e Cola</Label>
                      <Button variant="ghost" size="sm" onClick={copyPixString} className="h-8 px-2">
                        <Copy className="h-4 w-4 mr-1" />
                        {pixCopied ? "Copiado!" : "Copiar"}
                      </Button>
                    </div>
                    <Textarea value={pixQRCode} readOnly className="font-mono text-xs h-20" />
                  </div>
                )}

                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-700 rounded-md text-sm">
                  <p className="font-medium mb-1">Dicas para QR Code PIX funcionar corretamente:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Use apenas letras e números simples (sem acentos ou caracteres especiais)</li>
                    <li>Não use espaços no nome ou cidade</li>
                    <li>Para CNPJ/CPF, use apenas os números</li>
                    <li>Tente usar um valor simples como 1.00 para testar</li>
                    <li>Se continuar com problemas, tente deixar o valor em branco</li>
                  </ul>
                </div>
              </form>
            </TabsContent>

            {/* Aba Logo */}
            <TabsContent value="logo" className="space-y-4">
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Label htmlFor="logoEnabled" className="text-sm font-medium">
                    Adicionar Logo
                  </Label>
                  <Switch
                    id="logoEnabled"
                    checked={logoEnabled}
                    onCheckedChange={setLogoEnabled}
                    disabled={!logoImage}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="logoUpload" className="text-sm font-medium">
                    Selecionar Imagem
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="logoUpload"
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="w-full"
                    />
                    {logoImage && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={removeLogo}
                        className="flex-shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {logoImage && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label htmlFor="logoSize" className="text-sm font-medium">
                        Tamanho do Logo: {logoSize}px ({logoSizePercentage}%)
                      </Label>
                    </div>
                    <Slider
                      id="logoSize"
                      min={20}
                      max={Math.round(size * 0.3)} // Max 30% of QR code size
                      step={5}
                      value={[logoSize]}
                      onValueChange={(value) => setLogoSize(value[0])}
                      className="w-full"
                      disabled={!logoEnabled}
                    />
                  </div>
                )}

                {logoImage && (
                  <div className="flex justify-center p-4 bg-gray-100 dark:bg-gray-700 rounded-md">
                    <div className="relative">
                      <img
                        src={logoImage || "/placeholder.svg"}
                        alt="Logo Preview"
                        className="max-h-24 object-contain"
                      />
                    </div>
                  </div>
                )}

                <Button type="button" variant="outline" onClick={downloadQRCode} className="w-full" disabled={!qrCode}>
                  <Download className="h-4 w-4 mr-2" />
                  Salvar QR Code com Logo
                </Button>
              </div>
            </TabsContent>

            {/* Aba Avançada */}
            <TabsContent value="advanced" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="color" className="text-sm font-medium">
                    Cor do QR Code
                  </Label>
                  <div className="flex mt-1">
                    <Input
                      id="color"
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-12 h-10 p-1 rounded-l-md"
                    />
                    <Input
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="flex-1 rounded-l-none"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="backgroundColor" className="text-sm font-medium">
                    Cor de Fundo
                  </Label>
                  <div className="flex mt-1">
                    <Input
                      id="backgroundColor"
                      type="color"
                      value={backgroundColor}
                      onChange={(e) => setBackgroundColor(e.target.value)}
                      className="w-12 h-10 p-1 rounded-l-md"
                    />
                    <Input
                      type="text"
                      value={backgroundColor}
                      onChange={(e) => setBackgroundColor(e.target.value)}
                      className="flex-1 rounded-l-none"
                    />
                  </div>
                </div>
              </div>
              <div>
                <Label htmlFor="size" className="text-sm font-medium">
                  Tamanho: {size}x{size}px
                </Label>
                <Slider
                  id="size"
                  min={100}
                  max={2048}
                  step={50}
                  value={[size]}
                  onValueChange={(value) => {
                    setSize(value[0])
                    // Adjust logo size if it's too large for the new QR code size
                    if (logoSize > value[0] * 0.3) {
                      setLogoSize(Math.round(value[0] * 0.3))
                    }
                  }}
                  className="w-full mt-2"
                />
              </div>
              <div>
                <Label htmlFor="errorCorrection" className="text-sm font-medium">
                  Nível de Correção de Erro
                </Label>
                <Select value={errorCorrection} onValueChange={setErrorCorrection}>
                  <SelectTrigger id="errorCorrection" className="mt-1">
                    <SelectValue placeholder="Selecione o nível de correção" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="L">Baixo (7%)</SelectItem>
                    <SelectItem value="M">Médio (15%)</SelectItem>
                    <SelectItem value="Q">Quartil (25%)</SelectItem>
                    <SelectItem value="H">Alto (30%)</SelectItem>
                  </SelectContent>
                </Select>
                {logoEnabled && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                    Recomendado usar nível "H" quando adicionar um logo
                  </p>
                )}
              </div>
              <Button type="button" variant="outline" onClick={downloadQRCode} className="w-full" disabled={!qrCode}>
                <Download className="h-4 w-4 mr-2" />
                Salvar QR Code
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
        <CardFooter className="flex justify-center p-6 border-t dark:border-gray-700">
          {activeTab === "pix" && pixQRCode && (
            <motion.div
              ref={pixQrCodeRef}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="p-4 bg-white rounded-lg shadow-md"
            >
              <QRCodeSVG
                value={pixQRCode}
                size={size}
                fgColor={color}
                bgColor={backgroundColor}
                level={logoEnabled ? "H" : errorCorrection}
                includeMargin={true}
                imageSettings={imageSettings}
              />
            </motion.div>
          )}
          {activeTab === "wifi" && wifiQRCode && (
            <motion.div
              ref={wifiQrCodeRef}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="p-4 bg-white rounded-lg shadow-md"
            >
              <QRCodeSVG
                value={wifiQRCode}
                size={size}
                fgColor={color}
                bgColor={backgroundColor}
                level={logoEnabled ? "H" : errorCorrection}
                includeMargin={true}
                imageSettings={imageSettings}
              />
            </motion.div>
          )}
          {activeTab !== "pix" && activeTab !== "wifi" && qrCode && (
            <motion.div
              ref={qrCodeRef}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="p-4 bg-white rounded-lg shadow-md"
            >
              <QRCodeSVG
                value={qrCode}
                size={size}
                fgColor={color}
                bgColor={backgroundColor}
                level={logoEnabled ? "H" : errorCorrection}
                includeMargin={true}
                imageSettings={imageSettings}
              />
            </motion.div>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}
